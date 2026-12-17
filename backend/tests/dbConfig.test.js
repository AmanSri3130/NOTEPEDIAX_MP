import assert from 'node:assert/strict';
import test from 'node:test';

import { getMongoUri } from '../config/db.js';
import generateToken from '../utils/generateToken.js';

const withEnv = (values, action) => {
  const previous = new Map(
    Object.keys(values).map((key) => [key, process.env[key]])
  );
  for (const [key, value] of Object.entries(values)) {
    if (value === null) delete process.env[key];
    else process.env[key] = value;
  }
  try {
    return action();
  } finally {
    for (const [key, value] of previous) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
  }
};

test('getMongoUri resolves MONGO_URI with fallbacks to MONGODB_URI and MONGO_URL', () => {
  withEnv({ MONGO_URI: null, MONGODB_URI: 'mongodb+srv://alt/db', MONGO_URL: null }, () => {
    assert.equal(getMongoUri(), 'mongodb+srv://alt/db');
  });

  withEnv({ MONGO_URI: null, MONGODB_URI: null, MONGO_URL: 'mongodb+srv://url/db' }, () => {
    assert.equal(getMongoUri(), 'mongodb+srv://url/db');
  });

  withEnv({ MONGO_URI: 'mongodb+srv://primary/db', MONGODB_URI: 'mongodb+srv://alt/db', MONGO_URL: null }, () => {
    assert.equal(getMongoUri(), 'mongodb+srv://primary/db');
  });
});

test('generateToken signs JWT and sets cookie even when JWT_SECRET is omitted', () => {
  const cookies = [];
  const mockRes = {
    cookie: (name, value, options) => cookies.push({ name, value, options }),
  };

  withEnv({ JWT_SECRET: null }, () => {
    generateToken(mockRes, '507f1f77bcf86cd799439011', 'free_student');
  });

  assert.equal(cookies.length, 1);
  assert.equal(cookies[0].name, 'jwt');
  assert.ok(cookies[0].value.length > 20);
  assert.equal(cookies[0].options.httpOnly, true);
});
