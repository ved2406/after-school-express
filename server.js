require("dotenv").config();
const express = require("express");
const cors = require("cors");
const path = require("path");
const { MongoClient, ObjectId } = require("mongodb");

// The app is set up to accept requests and read JSON data sent by the frontend.
const app = express();
app.use(cors());
app.use(express.json());

// Logger middleware: runs on every request
app.use((req, res, next) => {
  console.log(`${new Date().toISOString()} - ${req.method} ${req.url}`);    //Prints the information about the request to the console.
  next();
});

// Static file middleware: serves lesson images
app.use("/images", express.static(path.join(__dirname, "images")));   

// If the image wasn't found above, returns an error message
app.use("/images", (req, res) => {
  res.status(404).json({ error: "Image not found" });
});

// The connection string comes from the environment and lets the routes access MongoDB.
const client = new MongoClient(process.env.MONGODB_URI);
let db;

// GET: all lessons
// This route reads all lessons from MongoDB and sends them back in the response.
app.get("/lessons", async (req, res) => {
  const lessons = await db.collection("lesson").find({}).toArray();
  res.json(lessons);
});

// GET: search lessons by subject, location, price or spaces
// This route checks the search text against lesson subjects, locations, prices, and spaces.
app.get("/search", async (req, res) => {
  const query = (req.query.q || "").trim().toLowerCase();
  const lessons = await db.collection("lesson").find({}).toArray();

  if (query === "") {
    return res.json(lessons);
  }

  const results = lessons.filter(lesson => {       // Each lesson is checked to see if the search text appears in any of these attributes or not.
    return (
      String(lesson.subject).toLowerCase().includes(query) ||
      String(lesson.location).toLowerCase().includes(query) ||
      String(lesson.price).includes(query) ||
      String(lesson.space).includes(query)
    );
  });

  res.json(results);
});

// GET: all teachers
// This route reads all teacher records from MongoDB and returns them in the response.
app.get("/teachers", async (req, res) => {
  const teachers = await db.collection("teacher").find({}).toArray();
  res.json(teachers);
});

// GET: all lessons taught by one teacher
// This route uses the teacher ID in the URL to find and return that teacher's lessons.
app.get("/teachers/:id/lessons", async (req, res) => {
  
  if (!ObjectId.isValid(req.params.id)) {           //The Id requested should be a valid ObjectId, otherwise it will return an error.
    return res.status(400).json({ error: "Invalid teacher id" });  
  }

  const teacher = await db.collection("teacher").findOne({
    _id: new ObjectId(req.params.id)
  });

  // If the ID is valid but no teacher matches it, the route returns an error message.
  if (!teacher) {
    return res.status(404).json({ error: "Teacher not found" });
  }

  // The stored lesson IDs are converted so MongoDB can match them to lesson records.
  const ids = teacher.lessonIDs.map(id => new ObjectId(id));
  const lessons = await db.collection("lesson")
    .find({ _id: { $in: ids } })
    .toArray();

  res.json(lessons);
});

// POST: save a new order
// This route checks the order details and saves them as a new order.
app.post("/orders", async (req, res) => {
  const { name, phone, lessonIDs, spaces } = req.body;

//Checks if these details are present in the request.
  if (!name || !phone || !lessonIDs || !spaces) {
    return res.status(400).json({ error: "Missing order details" });
  }

  const result = await db.collection("order").insertOne({
    name,
    phone,
    lessonIDs,
    spaces
  });

  res.status(201).json({ message: "Order saved", id: result.insertedId });
});

// PUT: update any attribute of a lesson
app.put("/lessons/:id", async (req, res) => {              //This route updates the lesson record with the ID requested in the URL.
  const result = await db.collection("lesson").updateOne(
    { _id: new ObjectId(req.params.id) },
    { $set: req.body }
  );

  // If no lesson matches the ID, the route responds that the lesson was not found.
  if (result.matchedCount === 0) {
    return res.status(404).json({ error: "Lesson not found" });
  }

  res.json({ message: "Lesson updated" });
});

// GET: how many slots have been purchased for one lesson
// This route checks orders for the lesson and returns how many times it was purchased.
app.get("/enrolment/:lessonid", async (req, res) => {
  const lessonId = req.params.lessonid;

  const orders = await db.collection("order")
    .find({ lessonIDs: lessonId })
    .toArray();

  let slotsPurchased = 0;
  // Each time the lesson ID appears in an order, one is added to the purchased slot total.
  orders.forEach(order => {
    order.lessonIDs.forEach(id => {
      if (id === lessonId) {
        slotsPurchased++;
      }
    });
  });

  res.json({ lessonId: lessonId, slotsPurchased: slotsPurchased });
});

async function start() {
  // The database connection is opened before the app starts listening for requests.
  await client.connect();
  db = client.db("after-school");
  console.log("Connected to MongoDB Atlas");

  // The server uses the PORT from the environment, or 3000 if none found.
  const port = process.env.PORT || 3000;
  app.listen(port, () => console.log(`Server running on port ${port}`));
}

start();