const axios = require('axios');
const { Worker, isMainThread, parentPort, workerData } = require('worker_threads');

const BASE_URL = 'http://localhost:4567/api';
const FORM_ID = 'cmklwdgh6000513svqazw9its';
const TARGET_TOTAL = process.env.TARGET_TOTAL ? parseInt(process.env.TARGET_TOTAL) : 10000;
const DURATION_MS = 60000; // 1 minute
const WORKERS = 400;

if (isMainThread) {
  console.log(`Starting load test: ${TARGET_TOTAL} submissions over ${DURATION_MS / 1000}s using ${WORKERS} workers...`);
  
  const startTime = Date.now();
  let totalSuccess = 0;
  let totalFail = 0;
  let completedWorkers = 0;

  for (let i = 0; i < WORKERS; i++) {
    const worker = new Worker(__filename, {
      workerData: {
        workerId: i,
        targetPerWorker: Math.ceil(TARGET_TOTAL / WORKERS),
        interval: DURATION_MS / (TARGET_TOTAL / WORKERS)
      }
    });

    worker.on('message', (msg) => {
      if (msg.type === 'stats') {
        totalSuccess += msg.success;
        totalFail += msg.fail;
      } else if (msg.type === 'done') {
        completedWorkers++;
        if (completedWorkers === WORKERS) {
          const endTime = Date.now();
          const durationS = (endTime - startTime) / 1000;
          console.log('\n--- Test Results ---');
          console.log(`Duration: ${durationS.toFixed(2)}s`);
          console.log(`Success: ${totalSuccess}`);
          console.log(`Failures: ${totalFail}`);
          console.log(`Actual Throughput: ${((totalSuccess + totalFail) / durationS * 60).toFixed(2)} RPM`);
          process.exit(0);
        }
      }
    });
  }
} else {
  const { workerId, targetPerWorker, interval } = workerData;
  let success = 0;
  let fail = 0;

  async function run() {
    for (let i = 0; i < targetPerWorker; i++) {
      try {
        await axios.post(`${BASE_URL}/forms/${FORM_ID}/submit`, {
          data: {
            name: `Load Test User ${workerId}-${i}`,
            email: `loadtest-${workerId}-${i}@example.com`,
            message: 'Testing system capacity for 10k RPM',
            timestamp: new Date().toISOString()
          }
        }, {
          headers: { 'User-Agent': 'load-test-agent' },
          timeout: 5000
        });
        success++;
      } catch (err) {
        if (fail === 0) {
          console.error(`First failure: ${err.response?.status} - ${JSON.stringify(err.response?.data)}`);
        }
        fail++;
      }
      
      // Update main thread every 10 requests
      if ((success + fail) % 10 === 0) {
        parentPort.postMessage({ type: 'stats', success, fail });
        success = 0;
        fail = 0;
      }

      // Spread requests over the interval
      await new Promise(resolve => setTimeout(resolve, interval));
    }
    
    parentPort.postMessage({ type: 'stats', success, fail });
    parentPort.postMessage({ type: 'done' });
  }

  run();
}
