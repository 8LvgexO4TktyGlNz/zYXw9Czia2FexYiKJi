import express from 'express';
import cors from 'cors';

const app = express();
app.use(cors());

app.get('/health', (req, res) => {
  res.json({ status: 'ok', service: 'backend-2' });
});

app.get('/data', (req, res) => {
  res.json({
    message: 'Backend 2',
    timestamp: new Date(),
    data: { value: 'Service 2 is working' }
  });
});

app.listen(8082, () => {
  console.log('Backend 2 running on port 8082');
});


