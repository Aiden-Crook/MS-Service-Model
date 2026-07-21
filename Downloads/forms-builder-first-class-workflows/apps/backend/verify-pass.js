const bcrypt = require('bcryptjs');

const password = 'admin123';
const hash = '$2a$10$m3THiUN6cEplTYcGljfbD.sB90G7zNzjZNnMK5CpcIT.xaSw/8Dvm';

bcrypt.compare(password, hash).then(res => {
  console.log('Match:', res);
});
