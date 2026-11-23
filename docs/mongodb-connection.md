# MongoDB connection setup

## Preferred connection string

Use the `mongodb+srv://` connection string supplied by MongoDB Atlas when the
deployment DNS resolver supports Atlas SRV and TXT discovery.

## Seed-list fallback

Some DNS resolvers return Atlas SRV records but time out on the required TXT
lookup. Symptoms include `PrismaClientInitializationError`, `ETIMEOUT`, and
successful TCP/TLS checks against the individual Atlas nodes.

In that environment, use the standard seed-list format instead:

```dotenv
DATABASE_URL="mongodb://<username>:<url-encoded-password>@<node-1>:27017,<node-2>:27017,<node-3>:27017/<database>?tls=true&authSource=admin&retryWrites=true&w=majority&appName=<cluster-name>"
```

Retrieve the current node names from the cluster's Atlas connection details or
its `_mongodb._tcp.<cluster-host>` SRV records. Do not commit `.env`, database
passwords, or complete connection strings.

After changing `DATABASE_URL`, fully restart the Next.js development or
production process. Environment changes are not guaranteed to propagate to an
already-running process.

If a connection string has been posted in a chat, issue, log, or commit, rotate
that database user's password immediately and update every deployment secret.
