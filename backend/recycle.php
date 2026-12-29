<?php
// All changes run in the inventory request's transaction.
function recycledRows()
{
    $rows = array_merge(
        query("SELECT 'product' AS type, cap AS item, cap, name AS title, serial AS info, deleted_at, deleted_by
        FROM products WHERE deleted_at IS NOT NULL")->fetchAll(),
        query("SELECT 'label' AS type, code AS item, code AS cap, 'Barcode' AS title, CONCAT('PDF #',pdf_id) AS info, deleted_at, deleted_by
        FROM labels WHERE deleted_at IS NOT NULL")->fetchAll(),
        query("SELECT 'movement' AS type, m.id AS item, m.cap, m.kind AS title, CONCAT(p.name,' · ',m.day) AS info, m.deleted_at, m.deleted_by
        FROM movements m JOIN products p ON p.cap=m.cap
        WHERE m.deleted_at IS NOT NULL AND m.deleted_with IS NULL AND p.deleted_at IS NULL")->fetchAll()
    );
    usort($rows, fn($a,$b) => $b['deleted_at'] <=> $a['deleted_at']);
    return $rows;
}

function recycleLabels($ids, $mode, $actor)
{
    $pdfs = [];
    foreach ($ids as $code) {
        $label = query("SELECT pdf_id,deleted_at FROM labels WHERE code=? FOR UPDATE", $code)->fetch();
        check($label && ($label['deleted_at'] === null) === ($mode === 'trash'), "Barcode selection changed. Refresh and retry.");
        check(!query("SELECT cap FROM products WHERE cap=? FOR UPDATE", $code)->fetch(),
            "Assigned barcodes are reserved, including those linked to deleted products.");
        $pdfs[$label['pdf_id']] = true;
        if ($mode === 'purge') query("DELETE FROM labels WHERE code=?", $code);
        else query("UPDATE labels SET deleted_at=IF(?='trash',NOW(),NULL),deleted_by=? WHERE code=?", $mode, $actor, $code);
    }
    foreach (array_keys($pdfs) as $id) {
        $stamp = query("SELECT UNIX_TIMESTAMP(created) FROM barcode_pdfs WHERE id=? FOR UPDATE", $id)->fetchColumn();
        $rows = query("SELECT code FROM labels WHERE pdf_id=? AND deleted_at IS NULL ORDER BY id FOR UPDATE", $id)->fetchAll(PDO::FETCH_COLUMN);
        if (!$rows && !query("SELECT id FROM labels WHERE pdf_id=? FOR UPDATE", $id)->fetch()) {
            query("DELETE FROM barcode_pdfs WHERE id=?", $id);
        } else {
            // Keep the batch identity while a label can still be restored.
            query("UPDATE barcode_pdfs SET content=? WHERE id=?", $rows ? barcodePdf($rows, $stamp) : '', $id);
        }
    }
}

function recycleProducts($ids, $mode, $actor)
{
    foreach ($ids as $cap) {
        $product = query("SELECT deleted_at FROM products WHERE cap=? FOR UPDATE", $cap)->fetch();
        check($product && ($product['deleted_at'] === null) === ($mode === 'trash'), "Product selection changed. Refresh and retry.");
        if ($mode === 'purge') {
            query("DELETE FROM movements WHERE cap=?", $cap);
            query("DELETE FROM products WHERE cap=?", $cap);
        } else {
            query("UPDATE products SET deleted_at=IF(?='trash',NOW(),NULL),deleted_by=? WHERE cap=?", $mode, $actor, $cap);
        }
    }
}

function recycleMovements($ids, $mode, $actor)
{
    $groups = [];
    foreach ($ids as $id) {
        check(ctype_digit((string)$id), "Invalid movement");
        $cap = query("SELECT cap FROM movements WHERE id=?", $id)->fetchColumn();
        check($cap !== false, "Movement no longer exists");
        $groups[$cap][$id] = true;
    }
    ksort($groups);
    foreach ($groups as $cap => $selected) {
        check(query("SELECT cap FROM products WHERE cap=? AND deleted_at IS NULL FOR UPDATE", $cap)->fetch(),
            "Restore the product first.");
        $events = query("SELECT * FROM movements WHERE cap=? ORDER BY id FOR UPDATE", $cap)->fetchAll();
        $active = array_values(array_filter($events, fn($e) => $e['deleted_at'] === null));
        $opening = $active[0];
        check(!isset($selected[$opening['id']]), "The opening receipt belongs to $cap. Delete the product instead.");
        $linked = [];
        if ($mode === 'trash') {
            foreach ($active as $i => $event) {
                if (!isset($selected[$event['id']])) continue;
                $return = ['Sell'=>'Sales Return', 'Rental'=>'Rental Return'][$event['kind']] ?? null;
                if ($return && ($active[$i+1]['kind'] ?? null) === $return) {
                    $linked[$active[$i+1]['id']] = $event['id'];
                }
            }
        }
        foreach ($events as $event) {
            $id = $event['id'];
            if (!isset($selected[$id]) && !isset($linked[$id])) continue;
            check(($event['deleted_at'] === null) === ($mode === 'trash') && !$event['deleted_with'],
                "Movement selection changed. Refresh and retry.");
            unset($selected[$id]);
            if ($mode === 'trash') {
                query("UPDATE movements SET deleted_at=NOW(),deleted_by=?,deleted_with=? WHERE id=?", $actor, $linked[$id] ?? null, $id);
            } elseif ($mode === 'restore') {
                query("UPDATE movements SET deleted_at=NULL,deleted_by=NULL,deleted_with=NULL WHERE id=? OR deleted_with=?", $id, $id);
            } else {
                query("DELETE FROM movements WHERE id=? OR deleted_with=?", $id, $id);
            }
        }
        check(!$selected, "Movement missing");
        // Replay from the original receipt. Reject conflicting edits instead of overwriting newer stock.
        $state = 'Stock on Hand';
        $location = json_decode($opening['details'], true)['location'] ?? null;
        $options = stockTransitions();
        foreach (query("SELECT * FROM movements WHERE cap=? AND deleted_at IS NULL AND id>? ORDER BY id FOR UPDATE", $cap, $opening['id']) as $e) {
            $kind = $e['kind'];
            check(($options[$state][$kind] ?? null) === $e['state'],
                "This would conflict with $kind for $cap. Resolve related movements first.");
            $state = $e['state'];
            if ($kind === 'Stock Transfer') $location = trim(json_decode($e['details'], true)['reference']);
        }
        query("UPDATE products SET state=?,location=COALESCE(?,location) WHERE cap=?", $state, $location, $cap);
    }
}

function changeInventoryRecords($request, $actor)
{
    $ids = $request['ids'] ?? [];
    $mode = $request['mode'] ?? '';
    if ($mode !== 'trash') $actor = null;
    check(in_array($mode, ['trash','restore','purge'], true), 'Invalid recycle action');
    check(is_array($ids) && count($ids) && count($ids) <= 2000, 'Select 1 to 2000 records');
    foreach ($ids as $id) check(is_int($id) || is_string($id), 'Invalid selection');
    sort($ids, SORT_STRING);
    switch ($request['type'] ?? '') {
        case 'label': recycleLabels($ids, $mode, $actor); break;
        case 'product': recycleProducts($ids, $mode, $actor); break;
        case 'movement': recycleMovements($ids, $mode, $actor); break;
        default: throw new DomainException('Unknown record type');
    }
}
