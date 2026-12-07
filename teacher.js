require("dotenv").config();
const { MongoClient } = require("mongodb");

async function run() {
  // The database connection is opened so the script can read lessons and save teachers.
  const client = new MongoClient(process.env.MONGODB_URI);
  await client.connect();
  const db = client.db("after-school");

  // All lessons are loaded so their IDs can be linked to the teachers below.
  const lessons = await db.collection("lesson").find({}).toArray();

  // finds a lesson by subject and returns its id as a string
  const idOf = subject => String(lessons.find(l => l.subject === subject)._id);       // This helper finds the matching lesson and formats its ID for the teacher records.

  // Each teacher is listed with the lesson IDs they teach.
  const teachers = [
    { firstName: "Sarah", lastName: "Khan", lessonIDs: [idOf("Maths"), idOf("Science"), idOf("Chess")] },
    { firstName: "James", lastName: "Wilson", lessonIDs: [idOf("English"), idOf("Drama")] },
    { firstName: "Priya", lastName: "Patel", lessonIDs: [idOf("Music"), idOf("Art"), idOf("Dance")] },
    { firstName: "Daniel", lastName: "Brown", lessonIDs: [idOf("Football"), idOf("Coding")] }
  ];

  // Existing teacher records are cleared before the new list is saved.
  await db.collection("teacher").deleteMany({});
  const result = await db.collection("teacher").insertMany(teachers);
  console.log("Teachers added:", result.insertedCount);

  // The database connection is closed after all the teacher records have been added.
  await client.close();
}

run();