import {
  BadRequestException,
  Injectable,
  type PipeTransform,
} from '@nestjs/common';
import type { z } from 'zod';

/** Validates route params (`@Param(new ZodParamsPipe(schema))`). */
@Injectable()
export class ZodParamsPipe<T> implements PipeTransform<unknown, T> {
  constructor(private readonly schema: z.ZodType<T>) {}

  transform(value: unknown): T {
    const result = this.schema.safeParse(value);
    if (!result.success) {
      throw new BadRequestException({
        message: 'Route parameters validation failed',
        issues: result.error.flatten(),
      });
    }
    return result.data;
  }
}
