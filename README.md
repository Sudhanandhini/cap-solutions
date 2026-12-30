# CAP Solutions inventory

React and Vite with a PHP JSON endpoint, PDO MySQL and InnoDB. Requires Node 22.12+, PHP 8+ with pdo_mysql, and MySQL 8 or MariaDB. Local checks used XAMPP MariaDB 10.4. Excel files are processed in the browser.

## Database files

Copy `.env.example` to `.env` at the project root on a fresh checkout. Set `DATABASE_URL` to the MySQL connection URL and percent-encode special characters in credentials. Keep the file private. A process-level DATABASE_URL overrides it. The PHP DB_* overrides below do not affect Prisma.

- `backend/schema.sql` defines users, labels, barcode_pdfs, products and movements. Run `npm run setup` for tables and initial account creation, or import the SQL into a selected database for tables only.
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

1. Generate up to 100 Code 128 labels at a time. Print them and attach one per device. Select Add Product or scan the CAP label into the product form. For a custom label, type or scan one unique code (1–30 characters, starting with a letter or digit, also allowing dots, underscores and hyphens). Letters are stored in uppercase. Barcode PDFs saves each batch automatically, including new labels from Add Product and Excel imports (up to 100 labels per PDF). Search by code, product, device category or serial number and filter by usage and PDF creation date. Downloading a match retrieves the entire batch. Each Generate action creates a separate PDF dated with the creation time of the first label in IST, even when two batches share the same second. Run npm run setup to group previously unarchived labels by their original creation second when upgrading.
2. Choose Fresh or Refurbished and a device category. Enter the manufacturer serial, configuration and price in INR. The tax percentage defaults to 18 and is editable per item. A supplier entry records Goods Receipt (GRN). Otherwise registration records Stock In.
3. Select a product row for its complete history and available actions. Sales and rentals immediately reduce available stock. Rental dates describe the contract, and stock stays rented until Rental Return. The bell shows overdue rentals and returns due today or in the next three days. It also flags products tied for the most all-time sales when no unit of that model is on hand. Use Stock In for items returning from repair, employee allocation or dispatch. Transfers only change location. Disposal and purchase returns are final.
4. Dashboard totals and rankings cover all records. Total Products includes retired devices. Stock In includes receipts and returns. Stock Out counts all issues from available stock. Stock on Hand counts available devices. The date selector changes the Stock Movement chart only.
5. Import / Export provides an XLSX template with category and condition dropdowns. Import up to 2,000 new items per batch. Leave CAP numbers empty to create labels or use previously generated unused numbers. Invalid or duplicate rows roll back the batch. Export includes configuration, status and tax-inclusive prices. Transaction history is stored in the database separately.

## Delete and restore records

Run `npm run setup` once on an existing deployment before serving the updated API. It adds the recycle fields to existing tables without reseeding inventory.

Both admin roles can select individual rows or all eligible rows on the current page. Use **Delete selected** and confirm. Open **Restore** beside it to search that section’s deleted records by item, date or admin. Choose **Restore** on a row or select multiple records and use **Restore selected**. The admin name is available for new deletions. Only a Super Admin can permanently delete records, with password confirmation. Existing SQL backups keep their original data until rotated.

- Product deletion hides its history and reserves the serial and barcode. Permanent deletion removes its entire history, including previously deleted movements, and releases the barcode.
- Stock Movements selects the movement shown in each row. Use History for earlier movements. Delete an opening receipt through its product. Sales and rentals include their linked returns. Changes recalculate stock and location. Conflicting histories cancel the whole operation.
- Barcode PDFs selects matching unused labels in each batch. Removing or restoring labels updates the same PDF. A batch with no active labels disappears until a label is restored.

## Daily backups

### OneDrive for admin backups on Windows

Sign in to the OneDrive desktop client with the intended work account. Confirm that **Backup Database → Cap-solution** appears under that account in File Explorer. Set `CAP_ONEDRIVE_ACCOUNT` to the work email in the project .env. Leave the account blank to disable copying. PHP must run under the same Windows user as OneDrive. Only `cap_solutions_demo` is backed up and synced. Existing live backups are left in place.

Run `php backend/backup.php` or use **Back up now**. Each successful run copies the four most recent local backup dates, verifies each copy by SHA-256 and rotates only matching database-prefixed SQL backups. Scheduled files end in `-1300.sql` and `-2200.sql`. Older date-only snapshots remain available until rotated. Use **Sync to OneDrive** or `php backend/backup.php --sync-only` to copy saved files without taking a new snapshot. The folder receives no application files. If copying fails, the local backup remains available and the scheduled job reports failure for retry. Check OneDrive online for upload completion. The app verifies the local sync folder only. Keep the folder private.

### Local storage and scheduling

Super Admin → Backups lists the current database's SQL files and last successful scheduled run. **Back up now** saves a separate timestamped snapshot. **Download SQL** requires the Super Admin password. The SQL contains customer details and password hashes. Keep the files private. The local files are unencrypted, so keep an encrypted copy on separate storage for disaster recovery.

On this Windows installation, snapshots are in `%LOCALAPPDATA%\CAP Solutions\backups\<database>`. The Windows task backs up `cap_solutions_demo` at 13:00 and 22:00 daily, local Windows time (IST). The user must be signed in, the project available and MySQL running. The task is configured to catch up when available and retry failures three times at 30-minute intervals. If a day is missed, four successful dates are retained. No inventory rows are removed.

On a new Windows installation, run `./backend/schedule.ps1` once to register the demo task and disable the previous live task for this installation. For other schedulers, run `php backend/backup.php --scheduled` at 13:00 and 22:00 IST. Set CAP_DATA_DIR to a private absolute path outside the project and web root for systems without LOCALAPPDATA. The web app and scheduled jobs must resolve the same directory and database credentials. Set CAP_MYSQLDUMP to the absolute path of the mysqldump executable if outside XAMPP. Both settings support process variables or the root .env. Production deployment requires the CLI scripts outside the public dist directory.

To verify or recover, create a separate empty UTF-8 database, select it in phpMyAdmin and import the SQL file. Check the users, labels, barcode_pdfs, products and movements tables before switching the app to that database. The backup excludes application files and environment configuration.

## Checks

With Chrome installed and Vite running at http://127.0.0.1:5173, run `npm test`. Tests start PHP on port 8097 and create a timestamped cap_solutions_test_ database with sample data for inspection. The test account uses a random password. The browser checks sign-in, worker permissions, stock movements, Excel and dashboard widths. Physical printer and scanner testing is separate.
