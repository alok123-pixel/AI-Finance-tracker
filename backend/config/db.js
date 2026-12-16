import mongoose from 'mongoose';

const connectDB = async () => {
  const mongodbURI = process.env.MONGO_URI;
  const projectName = 'AI-Finance-tracker';

  if (!mongodbURI) {
    throw new Error(
      `MONGO_URI is not defined in the environment variables for project: ${projectName}`
    );
  }

  mongoose.set('strictQuery', true);

  mongoose.connection.once('connected', () => {
    console.log('Database connected successfully');
  });

  mongoose.connection.on('error', (err) => {
    console.error('MongoDB connection error:', err.message);
  });

  await mongoose.connect(mongodbURI, { dbName: projectName });
};

export const disconnectDB = async () => {
  if (mongoose.connection.readyState !== 0) {
    await mongoose.disconnect();
    console.log('Database disconnected');
  }
};

export default connectDB;
