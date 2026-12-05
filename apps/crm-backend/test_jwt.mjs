import 'dotenv/config';
import { JwtService } from '@nestjs/jwt';

const jwtService = new JwtService({ secret: process.env.JWT_SECRET });

const payload = {
  sub: '1',
  email: 'don.vitron@gmail.com',
  role: 'admin',
  department: null,
  isManager: false,
};

const token = await jwtService.signAsync(payload);
console.log('Generated token:', token);

// Verify it
try {
  const decoded = await jwtService.verifyAsync(token);
  console.log('Decoded:', decoded);
} catch (e) {
  console.log('Verify error:', e.message);
}
