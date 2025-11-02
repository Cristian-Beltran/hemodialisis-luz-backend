// src/app/session/session.service.ts
import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Session } from '../entities/session.entity';
import { SessionData } from '../entities/session-data.entity';
import { Patient } from '../../users/entities/patient.entity';
import { CreateSessionDto } from '../dtos/create-session.dto';
import { CreateSessionDataDto } from '../dtos/create-session-data.dto';

@Injectable()
export class SessionService {
  constructor(
    @InjectRepository(Session)
    private readonly sessionRepo: Repository<Session>,
    @InjectRepository(SessionData)
    private readonly dataRepo: Repository<SessionData>,
    @InjectRepository(Patient)
    private readonly patientRepo: Repository<Patient>,
  ) {}

  async createSession(dto: CreateSessionDto): Promise<Session> {
    const patient = await this.patientRepo.findOne({
      where: { id: dto.patientId },
    });
    if (!patient) throw new NotFoundException('Patient not found');

    const session = this.sessionRepo.create({ patient });
    return this.sessionRepo.save(session);
  }

  async addSessionData(
    sessionId: string,
    dto: CreateSessionDataDto,
  ): Promise<SessionData> {
    const session = await this.sessionRepo.findOne({
      where: { id: sessionId },
    });
    if (!session) throw new NotFoundException('Session not found');

    const record = this.dataRepo.create({
      session,
      pulse: dto.pulse,
      oxygenSaturation: dto.oxygenSaturation,
      temperatureC: dto.temperatureC,
      systolic: dto.systolic,
      diastolic: dto.diastolic,
    });

    return this.dataRepo.save(record);
  }

  async closeSession(sessionId: string): Promise<Session> {
    const session = await this.sessionRepo.findOne({
      where: { id: sessionId },
    });
    if (!session) throw new NotFoundException('Session not found');
    if (session.endedAt) return session; // idempotente

    session.endedAt = new Date();
    return this.sessionRepo.save(session);
  }

  async findByPatient(patientId: string): Promise<Session[]> {
    const patientExists = await this.patientRepo.exist({
      where: { id: patientId },
    });
    if (!patientExists) throw new NotFoundException('Patient not found');

    return this.sessionRepo.find({
      where: { patient: { id: patientId } },
      relations: ['records', 'patient'],
      order: { startedAt: 'DESC', records: { recordedAt: 'ASC' } },
    });
  }

  async getAll(): Promise<Session[]> {
    return this.sessionRepo.find({
      relations: ['records', 'patient'],
      order: { startedAt: 'DESC', records: { recordedAt: 'ASC' } },
    });
  }
}
