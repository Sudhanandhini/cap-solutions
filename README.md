# CAP Solutions inventory

React and Vite with a PHP JSON endpoint, PDO MySQL and InnoDB. Requires Node 22.12+, PHP 8+ with pdo_mysql, and MySQL 8 or MariaDB. Local checks used XAMPP MariaDB 10.4. Excel files are processed in the browser.

## Local demo

Start the database, then run `npm ci` and `npm run dev`. Visit the URL printed by Vite. PHP listens on loopback port 8096. Demo mode opens a sample Super Admin and persists changes in `cap_solutions_demo`. After logout, use Open demo account to return. Do not use real customer details or passwords in this shared sample data.

## Set up real inventory

Stop the demo first. Run these commands from the project root in PowerShell. Set DB_HOST, DB_NAME, DB_USER and DB_PASSWORD as needed before setup and at runtime. Defaults are 127.0.0.1, cap_solutions, root and an empty password for local XAMPP. Use a dedicated database and account outside local development. Keep the demo database name reserved.

```powershell
$env:ADMIN_EMAIL = Read-Host "Super Admin email"
$env:ADMIN_PASSWORD = [System.Net.NetworkCredential]::new('', (Read-Host "Password (10+ characters)" -AsSecureString)).Password
npm run setup
Remove-Item Env:ADMIN_PASSWORD
npm run dev -- --live
```

Setup creates the schema and the first Super Admin only if there are no users. Sign in and use Manage Users to create worker Admins. Workers can manage all inventory, transactions and Excel operations. Only the Super Admin can list or create users.

For deployment run `npm run build`. Serve only the contents of dist at the site root using an HTTPS PHP server with the database environment variables configured. Keep CAP_DEMO unset. The build contains api.php and db.php. Disable PHP error display, enable error logs, limit login attempts at the web server and use a supported PHP version. Set post_max_size above the size of the JSON sent for imports. Never expose the development servers publicly.

## Workflow

1. Generate up to 100 Code 128 labels at a time. Print them and attach one per device. Select Add Product or scan the CAP label into the product form. Existing labels can be reprinted.
2. Choose Fresh or Refurbished and a device category. Enter the manufacturer serial, configuration and price in INR. The tax percentage defaults to 18 and is editable per item. A supplier entry records Goods Receipt (GRN). Otherwise registration records Stock In.
3. Select a product row for its complete history and available actions. Sales and rentals immediately reduce available stock. Rental dates describe the contract, and stock stays rented until Rental Return. The bell lists overdue and due-today rentals. Use Stock In for items returning from repair, employee allocation or dispatch. Transfers only change location. Disposal and purchase returns are final.
4. Dashboard totals and rankings cover all records. Total Products includes retired devices. Stock In includes receipts and returns. Stock Out counts all issues from available stock. Stock on Hand counts available devices. The date selector changes the Stock Movement chart only.
5. Import / Export provides an XLSX template with category and condition dropdowns. Import up to 2,000 new items per batch. Leave CAP numbers empty to create labels or use previously generated unused numbers. Invalid or duplicate rows roll back the batch. Export includes configuration, status and tax-inclusive prices. Transaction history is stored in the database separately.

## Checks

With Chrome installed and Vite running at http://127.0.0.1:5173, run `npm test`. Tests start PHP on port 8097 and create a timestamped cap_solutions_test_ database with sample data for inspection. The test account uses a random password. The browser checks sign-in, worker permissions, stock movements, Excel and dashboard widths. Physical printer and scanner testing is separate.
