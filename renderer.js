const faceapi = require('face-api.js');
const { ipcRenderer } = require('electron');

async function main() {
    try {
        const path = require('path');
        const modelsPath = path.join(__dirname, 'models');

        // Fix for Electron Renderer "Illegal constructor" canvas bug
        faceapi.env.monkeyPatch({
            Canvas: HTMLCanvasElement,
            Image: HTMLImageElement,
            ImageData: ImageData,
            Video: HTMLVideoElement,
            createCanvasElement: () => document.createElement('canvas'),
            createImageElement: () => document.createElement('img')
        });

        // 1. Load the AI Models from your local folder
        await faceapi.nets.ssdMobilenetv1.loadFromDisk(modelsPath);
        await faceapi.nets.faceLandmark68Net.loadFromDisk(modelsPath);
        await faceapi.nets.faceRecognitionNet.loadFromDisk(modelsPath);

        // 2. Setup Webcam
        const video = document.getElementById('video');
        const stream = await navigator.mediaDevices.getUserMedia({ video: true });
        video.srcObject = stream;

        let isPresent = true;
        let absenceCounter = 0;
        const ABSENCE_THRESHOLD = 5;
        let presenceCounter = 0;
        const PRESENCE_THRESHOLD = 2;

        // 3. Continuous Recognition Loop
        async function detectLoop() {
            if (video.readyState === 4) { // HAVE_ENOUGH_DATA
                // We only need landmarks to ensure it's a real face, we no longer need descriptors since we aren't locking to a single identity!
                const detections = await faceapi.detectAllFaces(video)
                    .withFaceLandmarks();

                let matched = false;

                // Calculate total video area to determine a relative face size threshold
                const totalVideoArea = video.videoWidth * video.videoHeight;
                // A face taking up > 3% of the screen is considered "in the foreground chair"
                const minimumFaceArea = totalVideoArea * 0.03;

                // Check if ANY face in the camera is a foreground user
                detections.forEach(fd => {
                    const faceArea = fd.detection.box.width * fd.detection.box.height;
                    // If a person is sitting in front of the laptop, their face area will easily exceed 3-5%
                    if (faceArea > minimumFaceArea) {
                        matched = true;
                    }
                });

                if (matched) {
                    document.getElementById('status').innerText = "Foreground user detected. Tracking...";
                    presenceCounter++;
                    absenceCounter = 0;
                    if (!isPresent && presenceCounter >= PRESENCE_THRESHOLD) {
                        isPresent = true;
                        console.log("Welcome back! Resuming...");
                        ipcRenderer.send('user-presence-changed', 'play');
                    }
                } else {
                    document.getElementById('status').innerText = "No one in foreground. Waiting...";
                    absenceCounter++;
                    presenceCounter = 0;
                    if (isPresent && absenceCounter >= ABSENCE_THRESHOLD) {
                        isPresent = false;
                        console.log("User away. Pausing...");
                        ipcRenderer.send('user-presence-changed', 'pause');
                    }
                }
            }

            // Wait 500ms before checking again
            setTimeout(detectLoop, 500);
        }

        detectLoop();
    } catch (error) {
        console.error("Initialization Error:", error);
        document.getElementById('status').innerText = "Error: " + error.message;
    }
}

main();