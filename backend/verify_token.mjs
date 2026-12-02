import 'dotenv/config';
import { JwtService } from '@nestjs/jwt';

const jwtService = new JwtService({ secret: process.env.JWT_SECRET });

const token = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiIxIiwiZW1haWwiOiJkb24udml0cm9uQGdtYWlsLmNvbSIsInJvbGUiOiJhZG1pbiIsImRlcGFydG1lbnQiOm51bGwiLCJpc01hbmFnZXIiOmZhbHNlLCJpYXQiOjE3OTU3ODkyNTEsImV4cCI6MTc5NTc5MDE1MX0.2GdQwUls6RJKDGsUF1QSGKq4rQhnqygbzJW-QFPlbQk';

try {
  const decoded = await jwtService.verifyAsync(token);
  console.log('Decoded:', decoded);
} catch (e) {
  console.log('Verify error:', e.message);
}
