<?php
// Code 128-B bar and space widths, in modules, indexed by symbol value.
function barcodeBars($code)
{
    static $widths = [
        '212222','222122','222221','121223','121322','131222','122213','122312','132212','221213',
        '221312','231212','112232','122132','122231','113222','123122','123221','223211','221132',
        '221231','213212','223112','312131','311222','321122','321221','312212','322112','322211',
        '212123','212321','232121','111323','131123','131321','112313','132113','132311','211313',
        '231113','231311','112133','112331','132131','113123','113321','133121','313121','211331',
        '231131','213113','213311','213131','311123','311321','331121','312113','312311','332111',
        '314111','221411','431111','111224','111422','121124','121421','141122','141221','112214',
        '112412','122114','122411','142112','142211','241211','221114','413111','241112','134111',
        '111242','121142','121241','114212','124112','124211','411212','421112','421211','212141',
        '214121','412121','111143','111341','131141','114113','114311','411113','411311','113141',
        '114131','311141','411131','211412','211214','211232','2331112',
    ];
    if (!preg_match('/^[A-Z0-9][A-Z0-9._-]{0,29}$/D', $code)) {
        throw new DomainException("Use 1–30 letters, numbers, dots, underscores or hyphens. Start with a letter or number.");
    }
    $sum = 104;
    $runs = $widths[104];
    foreach (str_split($code) as $i => $char) {
        $symbol = ord($char) - 32;
        $sum += ($i + 1) * $symbol;
        $runs .= $widths[$symbol];
    }
    return $runs . $widths[$sum % 103] . $widths[106];
}

// Vector bars on A4, with ten clear modules at each edge. The restricted
// alphabet above also makes each literal label safe inside PDF text operators.
function barcodePdf($codes, $created)
{
    $objects = [1 => '<< /Type /Catalog /Pages 2 0 R >>', 2 => '',
        3 => '<< /Type /Font /Subtype /Type1 /BaseFont /Courier >>'];
    $kids = [];
    $columns = max(array_map('strlen', $codes)) > 18 ? 1 : 2;
    $width = 540 / $columns;
    foreach (array_chunk($codes, 9 * $columns) as $page) {
        $heading = date("Y-m-d H:i:s", $created) . " IST   |   " . count($codes) .
            (count($codes) === 1 ? " barcode" : " barcodes");
        $stream = "BT /F1 10 Tf 27 818 Td ($heading) Tj ET\n";
        foreach ($page as $i => $code) {
            $x = 27 + ($i % $columns + 0.5) * $width;
            $y = 751 - 87 * intdiv($i, $columns);
            $runs = barcodeBars($code);
            $modules = 11 * (strlen($code) + 2) + 13;
            $scale = min(1.35, ($width - 14) / ($modules + 20));
            $stream .= sprintf("q %.5F 0 0 1 %.3F %d cm\n", $scale, $x - $modules * $scale / 2, $y);
            $offset = 0;
            foreach (str_split($runs) as $j => $run) {
                if ($j % 2 === 0) $stream .= "$offset 0 $run 48 re\n";
                $offset += (int)$run;
            }
            $stream .= sprintf("f Q\nBT /F1 11 Tf %.2F %d Td (%s) Tj ET\n", $x - strlen($code)*3.3, $y-15, $code);
        }
        $id = count($objects) + 1;
        $kids[] = "$id 0 R";
        $objects[] = "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 3 0 R >> >> /Contents " . ($id+1) . " 0 R >>";
        $bytes = gzcompress($stream);
        $objects[] = "<< /Length " . strlen($bytes) . " /Filter /FlateDecode >>\nstream\n" . $bytes . "\nendstream";
    }
    $objects[2] = "<< /Type /Pages /Count " . count($kids) . " /Kids [" . implode(' ', $kids) . "] >>";
    $pdf = "%PDF-1.4\n%\xe2\xe3\xcf\xd3\n";
    $size = count($objects) + 1;
    $xref = "xref\n0 $size\n0000000000 65535 f \n";
    foreach ($objects as $id => $body) {
        $xref .= sprintf("%010d 00000 n \n", strlen($pdf));
        $pdf .= "$id 0 obj\n$body\nendobj\n";
    }
    return $pdf . $xref . "trailer\n<< /Size $size /Root 1 0 R >>\nstartxref\n" . strlen($pdf) . "\n%%EOF\n";
}

function archiveBarcodes($codes)
{
    global $db;
    foreach (array_chunk($codes, 100) as $batch) {
        // Each request owns its batch, even if another request shares this timestamp.
        $created = query("SELECT UNIX_TIMESTAMP(created) FROM labels WHERE code=?", $batch[0])->fetchColumn();
        if ($created === false) throw new RuntimeException("Missing label creation time");
        query("INSERT INTO barcode_pdfs (content, created) VALUES (?, FROM_UNIXTIME(?))",
            barcodePdf($batch, $created), $created);
        $id = $db->lastInsertId();
        $marks = implode(',', array_fill(0, count($batch), '?'));
        $saved = query("UPDATE labels SET pdf_id=? WHERE pdf_id IS NULL AND code IN ($marks)", $id, ...$batch);
        if ($saved->rowCount() !== count($batch)) throw new RuntimeException("Could not archive every label");
    }
}

function initializeLabels()
{
    global $db;
    if (!query("SHOW COLUMNS FROM labels LIKE 'code'")->fetch()) {
        query("ALTER TABLE labels ADD code VARCHAR(30) UNIQUE, ADD pdf_id INT, ADD FOREIGN KEY (pdf_id) REFERENCES barcode_pdfs(id)");
    }
    $db->beginTransaction();
    query("UPDATE labels SET code=CONCAT('CAP-', LPAD(id,GREATEST(6,LENGTH(id)),'0')) WHERE code IS NULL");
    // Pre-archive labels only recorded their creation second, with no request ID.
    $old = query("SELECT created, code FROM labels WHERE pdf_id IS NULL ORDER BY id FOR UPDATE")
        ->fetchAll(PDO::FETCH_GROUP | PDO::FETCH_COLUMN);
    foreach ($old as $batch) archiveBarcodes($batch);
    $db->commit();
}
