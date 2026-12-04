/**
 * Creates every collection ("table") and every index up-front.
 *   npm run init-db          -> create collections + indexes
 *   npm run seed             -> also create demo user (demo@interviewai.dev / Demo@12345)
 *                               and admin user (admin@interviewai.dev / Admin@12345)
 */
import bcrypt from 'bcryptjs';
import mongoose from 'mongoose';
import { connectDB, disconnectDB } from '../config/db';
import { Answer, Evaluation, Interview, Question, Report, UsageLog, User, QuestionSet } from '../models';

async function main() {
  await connectDB();
  const models = [User, Interview, Question, Answer, Evaluation, Report, UsageLog, QuestionSet];

  for (const m of models) {
    await m.createCollection().catch(() => undefined); // ignore "already exists"
    await m.syncIndexes(); // create/update indexes declared in the schema
    console.log(`✔ ${m.collection.name}`);
  }

  if (process.argv.includes('--seed')) {
    const email = 'demo@interviewai.dev';
    if (!(await User.exists({ email }))) {
      await User.create({
        name: 'Demo User',
        email,
        passwordHash: await bcrypt.hash('Demo@12345', 12),
        profile: { targetRole: 'MERN Developer', experienceLevel: 'junior', skills: ['React', 'Node.js', 'MongoDB'] },
      });
      console.log('✔ demo user created: demo@interviewai.dev / Demo@12345');
    }
  }

  if (process.argv.includes('--seed')) {
    const adminEmail = 'admin@interviewai.dev';
    if (!(await User.exists({ email: adminEmail }))) {
      await User.create({ name: 'Admin', email: adminEmail, role: 'admin', passwordHash: await bcrypt.hash('Admin@12345', 12) });
      console.log('✔ admin user created: admin@interviewai.dev / Admin@12345  (change this password!)');
    }
  }

  const cols = await mongoose.connection.db!.listCollections().toArray();
  console.log('Collections in database:', cols.map((c) => c.name).join(', '));
  await disconnectDB();
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});