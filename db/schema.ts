import {sqliteTable,text,integer,primaryKey,index} from 'drizzle-orm/sqlite-core'
export const lectures=sqliteTable('lectures',{
 id:text().primaryKey(),owner:text().notNull(),title:text().notNull(),zoom:text().notNull(),start:integer().notNull(),end:integer().notNull(),closed:integer().notNull()
},t=>[index('owner_idx').on(t.owner)])
export const records=sqliteTable('records',{
 lecture:text().notNull().references(()=>lectures.id),matric:text().notNull(),name:text().notNull(),dept:text().notNull(),stamp:integer().notNull()
},t=>[primaryKey({columns:[t.lecture,t.matric]})])
