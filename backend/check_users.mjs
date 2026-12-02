import 'dotenv/config';
import { DataSource } from 'typeorm';

const dataSource = new DataSource({
  type: 'mysql',
  host: process.env.DB_HOST,
  port: Number(process.env.DB_PORT ?? 3306),
  username: process.env.DB_USERNAME,
  password: process.env.DB_PASSWORD,
  database: process.env.DB_DATABASE,
  synchronize: false,
  logging: false,
});

await dataSource.initialize();
const users = await dataSource.query(`SELECT id, email, full_name, role, status FROM users`);
console.log(JSON.stringify(users, null, 2));
await dataSource.destroy();
