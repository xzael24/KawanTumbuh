import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { QueryFailedError, Repository } from 'typeorm';
import { AppError } from '../common/app-error.js';
import { hashPassword } from '../common/crypto.util.js';
import { CreateUserDto } from './dto/create-user.dto.js';
import { User } from './entities/user.entity.js';

export interface PublicUser {
  id: string;
  username: string;
  email: string;
  termsAcceptedAt: Date;
  createdAt: Date;
  updatedAt: Date;
}

const UNIQUE_VIOLATION = '23505';

const emailTaken = () =>
  new AppError(409, 'EMAIL_TAKEN', 'Email sudah digunakan, gunakan email lain atau masuk');
const usernameTaken = () => new AppError(409, 'USERNAME_TAKEN', 'Username sudah digunakan');

function isUniqueViolation(error: unknown): boolean {
  if (!(error instanceof QueryFailedError)) {
    return false;
  }

  const driverError = error.driverError as { code?: string } | undefined;
  return (driverError?.code ?? (error as unknown as { code?: string }).code) === UNIQUE_VIOLATION;
}

@Injectable()
export class UsersService {
  constructor(
    @InjectRepository(User)
    private readonly usersRepository: Repository<User>,
  ) {}

  static toPublic(user: User): PublicUser {
    return {
      id: user.id,
      username: user.username,
      email: user.email,
      termsAcceptedAt: user.terms_accepted_at,
      createdAt: user.created_at,
      updatedAt: user.updated_at,
    };
  }

  async create(dto: CreateUserDto): Promise<User> {
    const email = dto.email.trim().toLowerCase();

    if (await this.existsByEmail(email)) {
      throw emailTaken();
    }

    if (await this.existsByUsername(dto.username)) {
      throw usernameTaken();
    }

    const user = this.usersRepository.create({
      username: dto.username.trim(),
      email,
      password: hashPassword(dto.password),
      terms_accepted_at: new Date(),
      emailVerifiedAt: null,
    });

    try {
      return await this.usersRepository.save(user);
    } catch (error) {
      if (isUniqueViolation(error)) {
        throw (await this.existsByEmail(email)) ? emailTaken() : usernameTaken();
      }
      throw error;
    }
  }

  async findById(id: string): Promise<User> {
    const user = await this.usersRepository.findOne({ where: { id } });

    if (!user) {
      throw new NotFoundException('User tidak ditemukan');
    }

    return user;
  }

  async findByEmail(email: string): Promise<User | null> {
    return this.usersRepository.findOne({
      where: { email: email.trim().toLowerCase() },
    });
  }

  async findByUsername(username: string): Promise<User | null> {
    return this.usersRepository.findOne({
      where: { username: username.trim() },
    });
  }

  async existsByEmail(email: string): Promise<boolean> {
    return this.usersRepository.exists({
      where: { email: email.trim().toLowerCase() },
    });
  }

  async existsByUsername(username: string): Promise<boolean> {
    return this.usersRepository.exists({
      where: { username: username.trim() },
    });
  }

  async rename(id: string, username: string): Promise<PublicUser> {
    const user = await this.findById(id);
    if (username !== user.username) {
      try {
        if (await this.existsByUsername(username)) throw usernameTaken();
        await this.usersRepository.update({ id }, { username });
      } catch (error) {
        if (isUniqueViolation(error)) throw usernameTaken();
        throw error;
      }
      user.username = username;
    }
    return UsersService.toPublic(user);
  }

  /** Ubah kolom tertentu dan samakan objek di memori. */
  async save(user: User, changes: Partial<Pick<User, 'password' | 'emailVerifiedAt'>>): Promise<void> {
    Object.assign(user, changes);
    await this.usersRepository.update({ id: user.id }, changes);
  }
}
