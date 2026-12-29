# CAP Solutions inventory

React and Vite with a PHP JSON endpoint, PDO MySQL and InnoDB. Requires Node 22.12+, PHP 8+ with pdo_mysql, and MySQL 8 or MariaDB. Local checks used XAMPP MariaDB 10.4. Excel files are processed in the browser.

## Database files

Copy `.env.example` to `.env` at the project root on a fresh checkout. Set `DATABASE_URL` to the MySQL connection URL and percent-encode special characters in credentials. Keep the file private. A process-level DATABASE_URL overrides it. The PHP DB_* overrides below do not affect Prisma.

- `backend/schema.sql` defines users, labels, products and movements. Run `npm run setup` for tables and initial account creation, or import the SQL into a selected database for tables only.
- `backend/schema.prisma` maps those tables for Prisma. Run `npm run prisma:validate` to validate it. PHP uses PDO at runtime.
- Both tools use the live database URL. The PHP demo uses the same server with the separate database name `cap_solutions_demo`.

## Local demo

Start the database, then run `npm ci` and `npm run dev`. For a new demo database, set ADMIN_PASSWORD first using the PowerShell prompt below. Visit the URL printed by Vite and sign in as `CapSolution`. PHP listens on loopback port 8096. Sample inventory persists in `cap_solutions_demo`. Existing accounts retain their passwords across restarts.

## Set up real inventory

Stop the demo first. Run these commands from the project root in PowerShell. Set DB_HOST, DB_NAME, DB_USER and DB_PASSWORD as needed before setup and at runtime. Defaults are 127.0.0.1, cap_solutions, root and an empty password for local XAMPP. Use a dedicated database and account outside local development. Keep the demo database name reserved.

```powershell
$env:ADMIN_PASSWORD = [System.Net.NetworkCredential]::new('', (Read-Host "Password (8+ characters)" -AsSecureString)).Password
npm run setup
Remove-Item Env:ADMIN_PASSWORD
npm run dev -- --live
```

Setup creates the schema and the first Super Admin only if there are no users. Sign in as `CapSolution` and use Manage Users to create worker Admins. Workers sign in with their email and can manage all inventory, transactions and Excel operations. Only the Super Admin can list or create users.

For deployment run `npm run build`. Serve only the contents of dist at the site root using an HTTPS PHP server with the database environment variables configured. Keep CAP_DEMO unset. The build contains api.php and db.php. Disable PHP error display, enable error logs, limit login attempts at the web server and use a supported PHP version. Set post_max_size above the size of the JSON sent for imports. Never expose the development servers publicly.

## Workflow

1. Generate up to 100 Code 128 labels at a time. Print them and attach one per device. Select Add Product or scan the CAP label into the product form. Existing labels can be reprinted.
2. Choose Fresh or Refurbished and a device category. Enter the manufacturer serial, configuration and price in INR. The tax percentage defaults to 18 and is editable per item. A supplier entry records Goods Receipt (GRN). Otherwise registration records Stock In.
3. Select a product row for its complete history and available actions. Sales and rentals immediately reduce available stock. Rental dates describe the contract, and stock stays rented until Rental Return. The bell shows overdue rentals and returns due today or in the next three days. It also flags products tied for the most all-time sales when no unit of that model is on hand. Use Stock In for items returning from repair, employee allocation or dispatch. Transfers only change location. Disposal and purchase returns are final.
4. Dashboard totals and rankings cover all records. Total Products includes retired devices. Stock In includes receipts and returns. Stock Out counts all issues from available stock. Stock on Hand counts available devices. The date selector changes the Stock Movement chart only.
5. Import / Export provides an XLSX template with category and condition dropdowns. Import up to 2,000 new items per batch. Leave CAP numbers empty to create labels or use previously generated unused numbers. Invalid or duplicate rows roll back the batch. Export includes configuration, status and tax-inclusive prices. Transaction history is stored in the database separately.

## Checks

With Chrome installed and Vite running at http://127.0.0.1:5173, run `npm test`. Tests start PHP on port 8097 and create a timestamped cap_solutions_test_ database with sample data for inspection. The test account uses a random password. The browser checks sign-in, worker permissions, stock movements, Excel and dashboard widths. Physical printer and scanner testing is separate.
