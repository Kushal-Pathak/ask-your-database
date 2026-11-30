# Query Decomposition Reference

Classic Models PostgreSQL database — 50 natural language questions.

Each question is broken into intent, tables, columns, filters and joins. Extra operations describe DISTINCT, aggregation or grouping where required. `*` means all columns of the named table. Column names are shown in plain notation; SQL generation must double-quote case-sensitive identifiers. No question in this dataset requires a WHERE filter. The join conditions are listed separately.

Interpretation choices follow Task 1: price means buyPrice; list of vendors/countries/statuses/job titles means unique values; joined entity records include their requested related fields; optional relationships and zero counts are retained where specified; country whitespace is trimmed for grouping; monetary averages are rounded to two decimals. These are reference interpretations for student review, not instructions to pass the benchmark answers to the LLM.

## Q001. List all products

- **Intent:** Retrieve all products.
- **Tables:** products
- **Columns:** products.*
- **Filters:** None
- **Joins:** None
- **Additional operations:** None

## Q002. Get all customers

- **Intent:** Retrieve all customers.
- **Tables:** customers
- **Columns:** customers.*
- **Filters:** None
- **Joins:** None
- **Additional operations:** None

## Q003. Show all orders

- **Intent:** Retrieve all orders.
- **Tables:** orders
- **Columns:** orders.*
- **Filters:** None
- **Joins:** None
- **Additional operations:** None

## Q004. List all employees

- **Intent:** Retrieve all employees.
- **Tables:** employees
- **Columns:** employees.*
- **Filters:** None
- **Joins:** None
- **Additional operations:** None

## Q005. Get all offices

- **Intent:** Retrieve all offices.
- **Tables:** offices
- **Columns:** offices.*
- **Filters:** None
- **Joins:** None
- **Additional operations:** None

## Q006. Show all product lines

- **Intent:** Retrieve all product lines.
- **Tables:** productlines
- **Columns:** productlines.*
- **Filters:** None
- **Joins:** None
- **Additional operations:** None

## Q007. List all payments

- **Intent:** Retrieve all payments.
- **Tables:** payments
- **Columns:** payments.*
- **Filters:** None
- **Joins:** None
- **Additional operations:** None

## Q008. Get product names and prices

- **Intent:** Retrieve product names and purchase prices.
- **Tables:** products
- **Columns:** productName, buyPrice
- **Filters:** None
- **Joins:** None
- **Additional operations:** None

## Q009. Get customer names and cities

- **Intent:** Retrieve customer names and cities.
- **Tables:** customers
- **Columns:** customerName, city
- **Filters:** None
- **Joins:** None
- **Additional operations:** None

## Q010. List employee first and last names

- **Intent:** Retrieve employee first and last names.
- **Tables:** employees
- **Columns:** firstName, lastName
- **Filters:** None
- **Joins:** None
- **Additional operations:** None

## Q011. Get all order dates

- **Intent:** Retrieve the date of every order.
- **Tables:** orders
- **Columns:** orderDate
- **Filters:** None
- **Joins:** None
- **Additional operations:** None

## Q012. Show product vendor list

- **Intent:** Retrieve unique product vendors.
- **Tables:** products
- **Columns:** productVendor
- **Filters:** None
- **Joins:** None
- **Additional operations:** DISTINCT productVendor

## Q013. Get all product codes

- **Intent:** Retrieve every product code.
- **Tables:** products
- **Columns:** productCode
- **Filters:** None
- **Joins:** None
- **Additional operations:** None

## Q014. List all countries from offices

- **Intent:** Retrieve unique countries with offices.
- **Tables:** offices
- **Columns:** country
- **Filters:** None
- **Joins:** None
- **Additional operations:** DISTINCT country

## Q015. Show all order statuses

- **Intent:** Retrieve unique order status values.
- **Tables:** orders
- **Columns:** status
- **Filters:** None
- **Joins:** None
- **Additional operations:** DISTINCT status

## Q016. Get all payment amounts

- **Intent:** Retrieve every payment amount.
- **Tables:** payments
- **Columns:** amount
- **Filters:** None
- **Joins:** None
- **Additional operations:** None

## Q017. List all job titles

- **Intent:** Retrieve unique employee job titles.
- **Tables:** employees
- **Columns:** jobTitle
- **Filters:** None
- **Joins:** None
- **Additional operations:** DISTINCT jobTitle

## Q018. Get customer phone numbers

- **Intent:** Retrieve every customer phone number.
- **Tables:** customers
- **Columns:** phone
- **Filters:** None
- **Joins:** None
- **Additional operations:** None

## Q019. Show product MSRP values

- **Intent:** Retrieve MSRP for every product.
- **Tables:** products
- **Columns:** MSRP
- **Filters:** None
- **Joins:** None
- **Additional operations:** None

## Q020. List order numbers

- **Intent:** Retrieve every order number.
- **Tables:** orders
- **Columns:** orderNumber
- **Filters:** None
- **Joins:** None
- **Additional operations:** None

## Q021. Get orders with customer names

- **Intent:** Retrieve orders and their customer names.
- **Tables:** orders (o), customers (c)
- **Columns:** o.*, c.customerName (join key: customerNumber)
- **Filters:** None
- **Joins:** INNER JOIN: o.customerNumber = c.customerNumber
- **Additional operations:** None

## Q022. Get employees with office city

- **Intent:** Retrieve employees and their office cities.
- **Tables:** employees (e), offices (o)
- **Columns:** e.*, o.city (join key: officeCode)
- **Filters:** None
- **Joins:** INNER JOIN: e.officeCode = o.officeCode
- **Additional operations:** None

## Q023. Get payments with customer names

- **Intent:** Retrieve payments and their customer names.
- **Tables:** payments (p), customers (c)
- **Columns:** p.*, c.customerName (join key: customerNumber)
- **Filters:** None
- **Joins:** INNER JOIN: p.customerNumber = c.customerNumber
- **Additional operations:** None

## Q024. Get order details with product names

- **Intent:** Retrieve order line items and their product names.
- **Tables:** orderdetails (d), products (p)
- **Columns:** d.*, p.productName (join key: productCode)
- **Filters:** None
- **Joins:** INNER JOIN: d.productCode = p.productCode
- **Additional operations:** None

## Q025. Get products with product line description

- **Intent:** Retrieve products and the descriptions of their product lines.
- **Tables:** products (p), productlines (l)
- **Columns:** p.*, l.textDescription (join key: productLine)
- **Filters:** None
- **Joins:** INNER JOIN: p.productLine = l.productLine
- **Additional operations:** None

## Q026. Get customers with sales rep names

- **Intent:** Retrieve customers and their sales representative names, including unassigned customers.
- **Tables:** customers (c), employees (e)
- **Columns:** c.*, e.firstName, e.lastName; e.employeeNumber
- **Filters:** None
- **Joins:** LEFT JOIN: c.salesRepEmployeeNumber = e.employeeNumber
- **Additional operations:** None

## Q027. Get orders with customer city

- **Intent:** Retrieve orders and their customer cities.
- **Tables:** orders (o), customers (c)
- **Columns:** o.*, c.city (join key: customerNumber)
- **Filters:** None
- **Joins:** INNER JOIN: o.customerNumber = c.customerNumber
- **Additional operations:** None

## Q028. Get employees and their manager

- **Intent:** Retrieve employees and their manager names, including employees without managers.
- **Tables:** employees (e), employees (m, manager)
- **Columns:** e.*, m.firstName, m.lastName; m.employeeNumber
- **Filters:** None
- **Joins:** LEFT self JOIN: e.reportsTo = m.employeeNumber
- **Additional operations:** None

## Q029. Get orderdetails with product vendor

- **Intent:** Retrieve order line items and their product vendors.
- **Tables:** orderdetails (d), products (p)
- **Columns:** d.*, p.productVendor (join key: productCode)
- **Filters:** None
- **Joins:** INNER JOIN: d.productCode = p.productCode
- **Additional operations:** None

## Q030. Get payments with customer country

- **Intent:** Retrieve payments and their customer countries.
- **Tables:** payments (p), customers (c)
- **Columns:** p.*, c.country (join key: customerNumber)
- **Filters:** None
- **Joins:** INNER JOIN: p.customerNumber = c.customerNumber
- **Additional operations:** None

## Q031. Count customers per country

- **Intent:** Count customers in each country.
- **Tables:** customers
- **Columns:** country
- **Filters:** None
- **Joins:** None
- **Additional operations:** GROUP BY TRIM(country); COUNT(*). Trim country whitespace before grouping.

## Q032. Total payments per customer

- **Intent:** Calculate the total payment amount for each customer, including customers with no payments.
- **Tables:** customers (c), payments (p)
- **Columns:** c.customerNumber, c.customerName, p.customerNumber, p.amount
- **Filters:** None
- **Joins:** LEFT JOIN: c.customerNumber = p.customerNumber
- **Additional operations:** GROUP BY c.customerNumber, c.customerName; SUM(p.amount), round to 2 decimals and use 0 for missing totals.

## Q033. Number of orders per status

- **Intent:** Count orders for each order status.
- **Tables:** orders
- **Columns:** status
- **Filters:** None
- **Joins:** None
- **Additional operations:** GROUP BY status; COUNT(*).

## Q034. Products per product line

- **Intent:** Count products in each product line, including empty lines.
- **Tables:** productlines (l), products (p)
- **Columns:** l.productLine, p.productLine, p.productCode
- **Filters:** None
- **Joins:** LEFT JOIN: l.productLine = p.productLine
- **Additional operations:** GROUP BY l.productLine; COUNT(p.productCode).

## Q035. Employees per office

- **Intent:** Count employees in each office, including empty offices.
- **Tables:** offices (o), employees (e)
- **Columns:** o.officeCode, o.city, e.officeCode, e.employeeNumber
- **Filters:** None
- **Joins:** LEFT JOIN: o.officeCode = e.officeCode
- **Additional operations:** GROUP BY o.officeCode, o.city; COUNT(e.employeeNumber).

## Q036. Total stock per product vendor

- **Intent:** Calculate total stock quantity for each product vendor.
- **Tables:** products
- **Columns:** productVendor, quantityInStock
- **Filters:** None
- **Joins:** None
- **Additional operations:** GROUP BY productVendor; SUM(quantityInStock).

## Q037. Average buy price per product line

- **Intent:** Calculate average purchase price for each product line.
- **Tables:** products
- **Columns:** productLine, buyPrice
- **Filters:** None
- **Joins:** None
- **Additional operations:** GROUP BY productLine; AVG(buyPrice), rounded to 2 decimals.

## Q038. Orders per customer

- **Intent:** Count orders placed by each customer, including customers without orders.
- **Tables:** customers (c), orders (o)
- **Columns:** c.customerNumber, c.customerName, o.customerNumber, o.orderNumber
- **Filters:** None
- **Joins:** LEFT JOIN: c.customerNumber = o.customerNumber
- **Additional operations:** GROUP BY c.customerNumber, c.customerName; COUNT(o.orderNumber).

## Q039. Max MSRP per product line

- **Intent:** Find the highest MSRP in each product line.
- **Tables:** products
- **Columns:** productLine, MSRP
- **Filters:** None
- **Joins:** None
- **Additional operations:** GROUP BY productLine; MAX(MSRP).

## Q040. Min buy price per vendor

- **Intent:** Find the lowest purchase price for each vendor.
- **Tables:** products
- **Columns:** productVendor, buyPrice
- **Filters:** None
- **Joins:** None
- **Additional operations:** GROUP BY productVendor; MIN(buyPrice).

## Q041. Total number of customers

- **Intent:** Count all customers.
- **Tables:** customers
- **Columns:** All rows (no specific column required)
- **Filters:** None
- **Joins:** None
- **Additional operations:** COUNT(*)

## Q042. Total number of products

- **Intent:** Count all products.
- **Tables:** products
- **Columns:** All rows (no specific column required)
- **Filters:** None
- **Joins:** None
- **Additional operations:** COUNT(*)

## Q043. Total revenue from payments

- **Intent:** Calculate total money received from recorded payments.
- **Tables:** payments
- **Columns:** amount
- **Filters:** None
- **Joins:** None
- **Additional operations:** SUM(amount), rounded to 2 decimals

## Q044. Average product price

- **Intent:** Calculate average product purchase price.
- **Tables:** products
- **Columns:** buyPrice
- **Filters:** None
- **Joins:** None
- **Additional operations:** AVG(buyPrice), rounded to 2 decimals

## Q045. Max payment amount

- **Intent:** Find the highest individual payment amount.
- **Tables:** payments
- **Columns:** amount
- **Filters:** None
- **Joins:** None
- **Additional operations:** MAX(amount)

## Q046. Min payment amount

- **Intent:** Find the lowest individual payment amount.
- **Tables:** payments
- **Columns:** amount
- **Filters:** None
- **Joins:** None
- **Additional operations:** MIN(amount)

## Q047. Count total orders

- **Intent:** Count all orders.
- **Tables:** orders
- **Columns:** All rows (no specific column required)
- **Filters:** None
- **Joins:** None
- **Additional operations:** COUNT(*)

## Q048. Total quantity in stock

- **Intent:** Calculate total units currently in stock across all products.
- **Tables:** products
- **Columns:** quantityInStock
- **Filters:** None
- **Joins:** None
- **Additional operations:** SUM(quantityInStock)

## Q049. Average MSRP

- **Intent:** Calculate average manufacturer suggested retail price.
- **Tables:** products
- **Columns:** MSRP
- **Filters:** None
- **Joins:** None
- **Additional operations:** AVG(MSRP), rounded to 2 decimals

## Q050. Number of employees

- **Intent:** Count all employees.
- **Tables:** employees
- **Columns:** All rows (no specific column required)
- **Filters:** None
- **Joins:** None
- **Additional operations:** COUNT(*)
