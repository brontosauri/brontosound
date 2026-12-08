import { Column, Entity, PrimaryGeneratedColumn } from "typeorm";

// An uploaded picture (an avatar, a band's logo), at GET /api/v1/pictures/<id>: its random id is its only address
@Entity()
export class Picture {
    @PrimaryGeneratedColumn('uuid')
    id: string;

    @Column({ type: 'blob', select: false })
    data: Buffer;

    @Column({ type: 'varchar' })
    mime: string;

    @Column({ type: 'datetime', default: () => 'CURRENT_TIMESTAMP' })
    creationDate: Date;
}
