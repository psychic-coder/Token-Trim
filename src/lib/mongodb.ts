import mongoose from "mongoose";

type MongooseCache = {
  connection: typeof mongoose | null;
  promise: Promise<typeof mongoose> | null;
};

const globalForMongoose = globalThis as typeof globalThis & {
  mongooseCache?: MongooseCache;
};

const cache = (globalForMongoose.mongooseCache ??= {
  connection: null,
  promise: null,
});

export async function connectToDatabase(): Promise<typeof mongoose> {
  if (cache.connection?.connection.readyState === 1) {
    return cache.connection;
  }

  const uri = process.env.MONGODB_URI || process.env.DATABASE_URL;
  if (!uri) {
    throw new Error("Set MONGODB_URI to connect to MongoDB Atlas.");
  }

  if (!cache.promise) {
    cache.promise = mongoose
      .connect(uri, {
        // Keep per-instance pools small for serverless traffic on Atlas M0.
        maxPoolSize: 5,
        // Avoid holding warm connections when a serverless instance is idle.
        minPoolSize: 0,
        // Reclaim connections between low-volume bursts.
        maxIdleTimeMS: 30_000,
      })
      .catch((error: unknown) => {
        cache.promise = null;
        throw error;
      });
  }

  cache.connection = await cache.promise;
  return cache.connection;
}
