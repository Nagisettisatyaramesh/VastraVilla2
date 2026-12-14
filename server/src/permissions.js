// Permission catalogue and default roles. Roles can be edited later in Admin → Users & Roles.
const PERMISSIONS = [
  ["dashboard.view", "Dashboard", "View dashboard and KPIs"],
  ["users.manage", "Users", "Create users, assign roles and branches"],
  ["roles.manage", "Users", "Edit roles and permissions"],
  ["logs.view", "Users", "View activity logs"],
  ["settings.manage", "Settings", "Store, GST, invoice and loyalty settings"],
  ["products.read", "Products", "View products"],
  ["products.write", "Products", "Create and edit products, media and prices"],
  ["inventory.read", "Inventory", "View stock and movements"],
  ["inventory.write", "Inventory", "Adjust stock, transfer between locations"],
  ["barcodes.print", "Inventory", "Generate and print barcode labels"],
  ["vendors.read", "Vendors", "View vendors and ledgers"],
  ["vendors.write", "Vendors", "Create and edit vendors"],
  ["purchases.read", "Purchases", "View purchase documents"],
  ["purchases.write", "Purchases", "Requests, quotes, POs, goods receipts, bills, vendor payments and returns"],
  ["sales.read", "Sales", "View sales, invoices and quotations"],
  ["sales.write", "Sales", "Quotations, B2B sales, returns and payments"],
  ["pos.use", "Sales", "Use the POS billing screen"],
  ["orders.read", "Orders", "View online orders"],
  ["orders.write", "Orders", "Update order status, shipments, cancel"],
  ["customers.read", "Customers", "View customers"],
  ["customers.write", "Customers", "Edit customers, approve retailers, loyalty and credit"],
  ["offers.write", "Offers", "Coupons, discounts, price lists and gift vouchers"],
  ["delivery.write", "Delivery", "Shipping zones and couriers"],
  ["accounts.read", "Accounts", "Ledgers, GST reports, P&L, balance sheet"],
  ["accounts.write", "Accounts", "Expenses and bank reconciliation"],
  ["reports.view", "Reports", "Sales, inventory, vendor and customer reports"],
  ["marketplace.manage", "Marketplace", "Approve sellers and products, commissions, payouts"],
  ["site.write", "Website", "Homepage content, collections, lookbook and reviews"],
  ["seller.portal", "Marketplace", "Seller portal: own products, orders and settlements"]
];

const ROLES = [
  ["Super Admin", "Full access", "*"],
  ["Store Manager", "Runs the shop and godown", ["dashboard.view", "products.read", "products.write", "inventory.read", "inventory.write", "barcodes.print", "vendors.read",
    "purchases.read", "purchases.write", "sales.read", "sales.write", "pos.use", "orders.read", "orders.write", "customers.read", "customers.write", "offers.write", "reports.view", "logs.view", "site.write"]],
  ["Cashier", "POS billing", ["pos.use", "sales.read", "customers.read", "products.read", "inventory.read"]],
  ["Inventory Staff", "Stock, barcodes and goods receipt", ["products.read", "inventory.read", "inventory.write", "barcodes.print", "purchases.read", "purchases.write"]],
  ["Accountant", "Accounts, GST and vendor payments", ["dashboard.view", "accounts.read", "accounts.write", "reports.view", "vendors.read", "purchases.read", "sales.read", "orders.read", "customers.read"]],
  ["Seller", "Marketplace seller portal", ["seller.portal"]]
];

module.exports = { PERMISSIONS, ROLES };
