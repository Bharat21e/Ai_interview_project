// Optional: create collections and indexes manually with the Mongo shell.
//   mongosh "mongodb://127.0.0.1:27017/interviewai" scripts/mongo-init.js
const names = ['users', 'interviews', 'questions', 'answers', 'evaluations', 'reports', 'usagelogs', 'questionsets'];
const existing = db.getCollectionNames();
names.forEach((n) => { if (!existing.includes(n)) db.createCollection(n); });

db.users.createIndex({ email: 1 }, { unique: true });
db.interviews.createIndex({ userId: 1, createdAt: -1 });
db.questions.createIndex({ interviewId: 1, order: 1 });
db.answers.createIndex({ interviewId: 1, questionId: 1 }, { unique: true });
db.evaluations.createIndex({ answerId: 1 }, { unique: true });
db.reports.createIndex({ interviewId: 1 }, { unique: true });
db.reports.createIndex({ userId: 1 });

db.questionsets.createIndex({ key: 1 });
db.questionsets.createIndex({ createdAt: 1 }, { expireAfterSeconds: 86400 }); // sets expire after 24 hours
db.usagelogs.createIndex({ createdAt: 1 });
db.usagelogs.createIndex({ userId: 1 });

print('Collections: ' + db.getCollectionNames().join(', '));