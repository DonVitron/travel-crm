import 'dotenv/config';
import { DataSource } from 'typeorm';
import bcrypt from 'bcryptjs';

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
const newPassword = 'admin123';
const passwordHash = await bcrypt.hash(newPassword, 10);
await dataSource.query(`UPDATE users SET password_hash = ? WHERE email = ?`, [passwordHash, 'don.vitron@gmail.com']);
console.log('Password updated for don.vitron@gmail.com');
await dataSource.destroy();
