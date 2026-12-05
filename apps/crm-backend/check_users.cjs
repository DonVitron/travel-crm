const { DataSource } = require('typeorm');

const User = require('./dist/users/user.entity').User;

const ds = new DataSource({
  type: 'mysql',
  host: '66.45.23.50',
  port: 3306,
  username: 'busines8_adm',
  password: '2X&S7)nMVFo0${#C',
  database: 'busines8_travelcrm',
  entities: [User],
  synchronize: false,
});

ds.initialize().then(async () => {
  const users = await ds.getRepository(User).find({select: ['id','email','fullName','role','isManager']});
  console.log(JSON.stringify(users, null, 2));
  await ds.destroy();
  process.exit(0);
}).catch(err => {
  console.error(err);
  process.exit(1);
});