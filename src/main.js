import { PhysicsVector } from './PhysicsVector.js';

import { BallState } from './BallState.js';

import { PhysicsEngine } from './PhysicsEngine.js';

import { SimulationScene } from './SimulationScene.js';

let balls = [];

const numBalls = 5;

const ballRadius = 0.25;

const suspensionY = 1.8;

// نصف المسافة بين خيطي الـ V لكل كرة - تطابق مواقع القضبان الأفقية z=±0.4 في المشهد
const STRING_SEPARATION = 0.4;

const engine = new PhysicsEngine();

const simScene = new SimulationScene('canvas-container');

function sliderToAirDensity(sliderValue) {

    return Math.max(0, sliderValue) * 25000;

}

function initSimulation() {

    balls = [];

    const specialCase = document.getElementById('special-case').value;

    const initialOffsetX = parseFloat(document.getElementById('init-offset-x')?.value || 1.2);

    const selectedBallIndex = parseInt(document.getElementById('ball-select')?.value || 0);

    const gravityValue = parseFloat(document.getElementById('gravity-slider')?.value || 9.81);

    const dampingValue = parseFloat(document.getElementById('damping-slider')?.value || 0.0001);

    engine.g = gravityValue;

    engine.airDensity = sliderToAirDensity(dampingValue);

    const startX = -((numBalls - 1) * (ballRadius * 2)) / 2;

    for (let i = 0; i < numBalls; i++) {

        let mass = 0.5;

        let length = 2.0;

        if (specialCase === 'mass-variance' && i === 2) {

            mass = 2.5;

        }

        if (specialCase === 'length-variance') {

            length = 1.4 + (i * 0.15);

        }

        const suspensionX = startX + i * (ballRadius * 2 + 0.0015);

        // مركز التعليق الأفقي (z=0 دوماً - منتصف المسافة بين خيطي الـ V)
        const suspensionPoint = new PhysicsVector(suspensionX, suspensionY, 0);

        const ball = new BallState(i, mass, ballRadius, length, suspensionPoint, STRING_SEPARATION);

        if (i === selectedBallIndex) {

            // بسبب التعليق المزدوج (V)، تتحرك الكرة حصراً ضمن مستوي z=0 (بندول مستوٍ)
            // ونصف قطر حركتها الفعلي هو planarRadius وليس length
            const maxHorizontal = ball.planarRadius * 0.95;

            let ox = Math.max(-maxHorizontal, Math.min(maxHorizontal, initialOffsetX));

            const calculatedY = suspensionY - Math.sqrt(Math.max(0, ball.planarRadius * ball.planarRadius - ox * ox));

            ball.position.set(suspensionX - ox, calculatedY, 0);

        } else {

            // نقطة الراحة الفعلية أخفض من suspensionY بمقدار planarRadius (وليس length)
            // لأن الخيطين المائلين (V) يرفعان الكرة عن الارتفاع الذي يعطيه خيط مفرد بنفس الطول
            ball.position.set(suspensionX, suspensionY - ball.planarRadius, 0);

        }

        if (specialCase === 'punctured-ball' && i === 0) {

            ball.isPunctured = true;

        }

        balls.push(ball);

    }

    simScene.createVisualBalls(balls);

}

function updateEnergyStats() {

    let totalEp = 0;

    let totalEk = 0;

    let totalRotationalEk = 0;

    for (let ball of balls) {

        // أدنى ارتفاع ممكن للكرة أصبح (suspensionY - planarRadius) بسبب التعليق المزدوج
        const h = ball.position.y - (suspensionY - ball.planarRadius);

        const ep = ball.mass * engine.g * h;

        const v2 = ball.velocity.lengthSq();

        const ek = 0.5 * ball.mass * v2;

        const w2 = ball.angularVelocity.lengthSq();

        const rotationalEk = 0.5 * ball.inertia * w2;

        totalEp += ep;

        totalEk += ek;

        totalRotationalEk += rotationalEk;

    }

    const totalEnergy = totalEp + totalEk + totalRotationalEk;

    document.getElementById('energy-stats').innerHTML =

        'طاقة الوضع: ' + totalEp.toFixed(2) + ' جول<br>' +

        'الطاقة الحركية: ' + totalEk.toFixed(2) + ' جول<br>' +

        'الطاقة الدورانية: ' + totalRotationalEk.toFixed(2) + ' جول<br>' +

        'الطاقة الكلية: ' + totalEnergy.toFixed(2) + ' جول';

}

const dt = 0.0005;

function animate() {

    requestAnimationFrame(animate);

    const specialCase = document.getElementById('special-case').value;

    const isFullyInelastic = (specialCase === 'inelastic');

    for (let step = 0; step < 15; step++) {

        engine.computeForces(balls, isFullyInelastic);

        engine.integrate(balls, dt);

    }

    for (let i = 0; i < balls.length; i++) {

        const ball = balls[i];

        if (ball.updatePuncturedState) {

            ball.updatePuncturedState(dt * 15);

        }

    }

    simScene.syncVisuals(balls);

    updateEnergyStats();

    simScene.render();

}

document.getElementById('reset-btn').addEventListener('click', initSimulation);

document.getElementById('special-case').addEventListener('change', initSimulation);

document.getElementById('ball-select')?.addEventListener('change', initSimulation);

function repositionSelectedBall() {

    const selectedBallIndex = parseInt(document.getElementById('ball-select')?.value || 0);

    const currentVal = parseFloat(document.getElementById('init-offset-x').value);

    document.getElementById('offset-val').innerText = currentVal.toFixed(1) + ' م';

    const startX = -((numBalls - 1) * (ballRadius * 2)) / 2;

    const suspensionX = startX + selectedBallIndex * (ballRadius * 2 + 0.0015);

    if (balls[selectedBallIndex]) {

        const ball = balls[selectedBallIndex];

        const maxHorizontal = ball.planarRadius * 0.95;

        let ox = Math.max(-maxHorizontal, Math.min(maxHorizontal, currentVal));

        const calculatedY = suspensionY - Math.sqrt(Math.max(0, ball.planarRadius * ball.planarRadius - ox * ox));

        ball.position.set(suspensionX - ox, calculatedY, 0);

        ball.velocity.set(0, 0, 0);

    }

}

document.getElementById('init-offset-x').addEventListener('input', repositionSelectedBall);

document.getElementById('gravity-slider')?.addEventListener('input', function (e) {

    document.getElementById('gravity-value').innerText = e.target.value + ' m/s²';

    engine.g = parseFloat(e.target.value);

});

document.getElementById('damping-slider')?.addEventListener('input', function (e) {

    document.getElementById('damping-value').innerText = e.target.value;

    engine.airDensity = sliderToAirDensity(parseFloat(e.target.value));

});

document.getElementById('snap-rope-btn').addEventListener('click', function () {

    const selectedBallIndex = parseInt(document.getElementById('ball-select')?.value || 0);

    if (balls.length > selectedBallIndex) {

        balls[selectedBallIndex].isRopeSnapped = true;

    }

});

document.getElementById('drop-multiple-btn')?.addEventListener('click', function () {

    if (balls.length > 0) {

        balls[0].isRopeSnapped = true;

        if (balls[1]) balls[1].isRopeSnapped = true;

    }

});

initSimulation();

animate();