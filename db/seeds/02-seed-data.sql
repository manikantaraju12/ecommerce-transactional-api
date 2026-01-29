-- Seed initial data

-- Insert users
INSERT INTO users (email, password) VALUES
  ('john.doe@example.com', '$2b$10$hashedpassword1'),
  ('jane.smith@example.com', '$2b$10$hashedpassword2');

-- Insert products with various stock levels
INSERT INTO products (name, price, stock) VALUES
  ('Laptop', 999.99, 5),
  ('Wireless Mouse', 29.99, 15),
  ('USB-C Cable', 9.99, 0),
  ('Mechanical Keyboard', 149.99, 8),
  ('Monitor', 299.99, 3);
