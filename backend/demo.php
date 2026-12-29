<?php
// Shared sample inventory for new demo databases. Never run on live inventory.
function demoInventory(): Generator
{
    $models = [
        'Laptop' => ['Dell Latitude 5420', 42500, [
            'Processor' => 'Intel Core i5', 'RAM' => '16 GB', 'SSD' => '512 GB',
            'Graphics' => 'Without graphic card', 'Screen size' => '14 inch', 'OS' => 'Windows 11 Pro',
        ]],
        'Monitor' => ['Dell 24" Monitor', 11500, [
            'Screen size' => '24 inch', 'Resolution' => '1920 × 1080', 'Refresh rate' => '60 Hz', 'Ports' => 'HDMI, DisplayPort',
        ]],
        'CPU' => ['HP EliteDesk 800', 24200, [
            'Processor' => 'Intel Core i5', 'RAM' => '16 GB', 'SSD' => '512 GB',
            'Graphics' => 'Without graphic card', 'OS' => 'Windows 11 Pro',
        ]],
        'SSD' => ['Samsung 980 SSD', 4200, ['Capacity' => '500 GB', 'Interface' => 'NVMe', 'Form factor' => 'M.2 2280']],
        'Mouse' => ['Logitech M185', 650, ['Connectivity' => 'Wireless USB', 'DPI' => '1000']],
        'Pendrive' => ['SanDisk Ultra', 550, ['Capacity' => '64 GB', 'Interface' => 'USB 3.0']],
        'Graphic Card' => ['NVIDIA RTX 3060', 28000, ['Chipset' => 'GeForce RTX 3060', 'VRAM' => '12 GB', 'Ports' => 'HDMI, DisplayPort']],
        'Memory Card' => ['SanDisk Extreme', 850, ['Capacity' => '64 GB', 'Speed class' => 'U3 / V30']],
    ];
    $states = ['Stock on Hand', 'Sold', 'Rented'];
    $i = 0;
    foreach ($models as $category => [$name, $price, $config]) {
        // One of each status per category, plus six extras split equally across statuses.
        $mix = $states;
        if ($i < 6) {
            $mix[] = $states[$i % 3];
        }
        foreach ($mix as $j => $state) {
            $condition = ($i + $j) % 2 === 0 ? 'Fresh' : 'Refurbished';
            yield compact('category', 'name', 'price', 'config', 'condition', 'state');
        }
        $i++;
    }
}

function demoContact($cap)
{
    return [
        'name' => 'Sample Client', 'company' => 'Demo Systems',
        'email' => strtolower($cap) . '@example.com', 'phone' => '0000000000',
        'address' => 'Demo Office, Bengaluru',
    ];
}

function seedDemoInventory($uid)
{
    foreach (demoInventory() as $i => $product) {
        $cap = label();
        $day = date('Y-m-d', strtotime('-' . intdiv(29 - $i, 4) . ' days'));
        addProduct($product + [
            'cap' => $cap, 'serial' => sprintf('SN%08d', $i + 1),
            'location' => 'Main Store', 'tax' => 18,
        ], $uid, $day);
        if ($product['state'] === 'Stock on Hand') {
            continue;
        }
        $details = demoContact($cap);
        $rental = $product['state'] === 'Rented';
        if ($rental) {
            $details += ['from' => $day, 'to' => date('Y-m-d', strtotime("$day +30 days"))];
        }
        recordEvent($cap, $rental ? 'Rental' : 'Sell', $product['state'], $details, $uid, $day);
    }
}
