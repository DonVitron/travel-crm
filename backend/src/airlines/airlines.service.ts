
import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { DataSource } from 'typeorm';
import { readdir } from 'node:fs/promises';
import { join, extname } from 'node:path';

const AIRLINES_DIRECTORY = join(
  process.cwd(),
  'public',
  'airlines',
);

const SUPPORTED_IMAGE_EXTENSIONS = new Set([
  '.png',
  '.jpg',
  '.jpeg',
  '.webp',
  '.svg',
]);

@Injectable()
export class AirlinesService {
  constructor(private readonly dataSource: DataSource) {}

  async listAirlines() {
    let files: string[];

    try {
      files = await readdir(AIRLINES_DIRECTORY);
    } catch {
      files = [];
    }

    const imageFiles = files
      .filter((file) =>
        SUPPORTED_IMAGE_EXTENSIONS.has(extname(file).toLowerCase()),
      )
      .map((filename) => ({
        code: filename.slice(0, -extname(filename).length).toUpperCase(),
        logoFilename: filename,
        logoUrl: `/airlines/${encodeURIComponent(filename)}`,
      }))
      .filter((file) => /^[A-Z0-9]{2,3}$/.test(file.code));

    const mappings = (await this.dataSource.query(
      `SELECT
         airline_code AS code,
         airline_name AS name,
         logo_filename AS logoFilename
       FROM airline_mappings`,
    )) as Array<{
      code: string;
      name: string;
      logoFilename: string;
    }>;

    const mappingsByCode = new Map(
      mappings.map((mapping) => [mapping.code, mapping]),
    );

    return {
      data: imageFiles.map((image) => {
        const mapping = mappingsByCode.get(image.code);

        return {
          ...image,
          name: mapping?.name ?? '',
          mapped: Boolean(mapping),
        };
      }),
    };
  }

  async saveAirlineMapping(body: {
    code?: unknown;
    name?: unknown;
  }) {
    const code =
      typeof body?.code === 'string'
        ? body.code.trim().toUpperCase()
        : '';

    const name =
      typeof body?.name === 'string'
        ? body.name.trim()
        : '';

    if (!/^[A-Z0-9]{2,3}$/.test(code)) {
      throw new BadRequestException('Invalid airline code.');
    }

    if (!name || name.length > 160) {
      throw new BadRequestException(
        'Airline name is required and must not exceed 160 characters.',
      );
    }

    const files = await readdir(AIRLINES_DIRECTORY).catch(() => []);

    const logoFilename = files.find(
      (file) =>
        file.slice(0, -extname(file).length).toUpperCase() === code &&
        SUPPORTED_IMAGE_EXTENSIONS.has(extname(file).toLowerCase()),
    );

    if (!logoFilename) {
      throw new NotFoundException(
        `No logo image was found for airline ${code}.`,
      );
    }

    await this.dataSource.query(
      `INSERT INTO airline_mappings (
         airline_code,
         airline_name,
         logo_filename
       )
       VALUES (?, ?, ?)
       ON DUPLICATE KEY UPDATE
         airline_name = VALUES(airline_name),
         logo_filename = VALUES(logo_filename),
         updated_at = CURRENT_TIMESTAMP`,
      [code, name, logoFilename],
    );

    return {
      data: {
        code,
        name,
        logoFilename,
        logoUrl: `/airlines/${encodeURIComponent(logoFilename)}`,
      },
    };
  }
}
