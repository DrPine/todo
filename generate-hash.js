#!/usr/bin/env node
const bcrypt = require('bcryptjs');

const password = process.argv[2] || 'Admin@2025Security';

bcrypt.hash(password, 10).then(hash => {
  console.log(`Hash for password "${password}":`)
  console.log(hash);
  console.log(`\nUse this in init.sql:`);
  console.log(`INSERT INTO users (email, password, is_admin) VALUES ('admin@localhost', '${hash}', TRUE);`);
  process.exit(0);
}).catch(err => {
  console.error(err);
  process.exit(1);
});
