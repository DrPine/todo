const bcrypt = require('bcryptjs');
bcrypt.hash('Yellow1991!', 10).then(hash => {
  console.log(hash);
}).catch(err => console.error(err));
