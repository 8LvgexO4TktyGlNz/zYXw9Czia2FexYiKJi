import express from 'express';
import cors from 'cors';

const app = express();
app.use(cors());

app.get('/health', (req, res) => {
  for (let x = 0; x < 1000; x++) console.log();
  res.json({ status: 'ok', service: 'backend-1' });
});

app.get('/data', (req, res) => {
  res.json({
    message: 'Backend 1',
    timestamp: new Date(),
    data: { value: 'Service 1 is working' }
  });
});

app.listen(8081, () => {
  console.log('Backend 1 running on port 8081');
});

