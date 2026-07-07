import { PhysicsVector } from './PhysicsVector.js';

export class PhysicsEngine {

    constructor() {

        this.g = 9.81;

        this.airDensity = 1.225;

        this.suspensionY = 1.8;

    }

    computeForces(balls, isFullyInelastic) {

        balls.forEach(ball => {

            ball.resetForces();

            // 1. الجاذبية
            const gravityY = -this.g * ball.mass;

            ball.netForce.add(new PhysicsVector(0, gravityY, 0));

            // 2. مقاومة الهواء الحقيقية: Fd = 0.5 * ρ * v² * Cd * A
            const velocityMagnitude = ball.velocity.length();

            let dragForce = new PhysicsVector(0, 0, 0);

            if (velocityMagnitude > 1e-6 && this.airDensity > 0) {

                const crossSectionalArea = Math.PI * ball.radius * ball.radius;

                const dragMagnitude = 0.5 * this.airDensity * velocityMagnitude * velocityMagnitude * ball.dragCoefficient * crossSectionalArea;

                dragForce = ball.velocity.clone().normalize().multiplyScalar(-dragMagnitude);

                ball.netForce.add(dragForce);

            }

            // اضطراب حراري عند انعدام الجاذبية (نفس المنطق الأصلي دون تغيير)
            if (this.g === 0 && this.airDensity > 0) {

                const crossSectionalArea = Math.PI * ball.radius * ball.radius;

                const gamma = 0.5 * this.airDensity * ball.dragCoefficient * crossSectionalArea;

                const thermalIntensity = Math.sqrt(gamma * 0.1);

                const fThermalX = (Math.random() - 0.5) * thermalIntensity;

                const fThermalY = (Math.random() - 0.5) * thermalIntensity;

                const fThermalZ = (Math.random() - 0.5) * thermalIntensity;

                ball.netForce.add(new PhysicsVector(fThermalX, fThermalY, fThermalZ));

            }

            if (ball.isRopeSnapped) return;

            // ---------------------------------------------------------------
            // تعليق مزدوج على شكل V: خيطان متساويان بالطول L، من نقطتين
            // متناظرتين حول مستوي z = ball.suspension.z بفارق stringSeparation (a).
            //
            // الاشتقاق: بما أن الخيطين متساويان ومتناظران في z، فإن تقاطع
            // الكرتين الوهميتين (كل منهما نصف قطرها L حول إحدى نقطتي التعليق)
            // هو دائرة تقع بالكامل ضمن المستوي z = ball.suspension.z، نصف
            // قطرها R = sqrt(L² - a²) = ball.planarRadius.
            //
            // إذن حركة الكرة تُختزل فعلياً إلى بندول مستوٍ (درجة حرية واحدة
            // على تلك الدائرة) + قيد صارم يمنع أي خروج عن المستوى (وهذا بالضبط
            // ما يمنع "الانحراف الجانبي" فيزيائياً، بدل قصّه برمجياً بلا مبرر).
            // ---------------------------------------------------------------

            const dx = ball.position.x - ball.suspension.x;

            const dy = ball.position.y - this.suspensionY;

            const planarDist = Math.sqrt(dx * dx + dy * dy);

            if (planarDist > 1e-9) {

                const rHatX = dx / planarDist;

                const rHatY = dy / planarDist;

                // تفكيك السرعة (داخل المستوي فقط) إلى مركبة شعاعية ومماسية
                const vRadial = ball.velocity.x * rHatX + ball.velocity.y * rHatY;

                const vTangentialSq = Math.max(
                    0,
                    (ball.velocity.x * ball.velocity.x + ball.velocity.y * ball.velocity.y) - vRadial * vRadial
                );

                const nonTensionRadialComponent = ball.netForce.x * rHatX + ball.netForce.y * rHatY;

                // T = (القوى غير الشد باتجاه الخارج) + m*v_t²/R  (نفس منطق الخيط المفرد لكن بـ R بدل L)
                let tensionMagnitude = nonTensionRadialComponent + (ball.mass * vTangentialSq) / ball.planarRadius;

                // الخيوط لا يمكن أن "تدفع" - فقط تشد
                if (tensionMagnitude > 0) {

                    ball.netForce.x -= tensionMagnitude * rHatX;

                    ball.netForce.y -= tensionMagnitude * rHatY;

                }

            }

            // الخيطان معاً يلغيان أي قوة عمودية على مستوي التأرجح (منع الانحراف الجانبي فيزيائياً)
            ball.netForce.z = 0;

        });

        this.resolveCollisions(balls, isFullyInelastic);

    }

    resolveCollisions(balls, isFullyInelastic) {

        const restitution = isFullyInelastic ? 0.0 : 1.0;

        for (let i = 0; i < balls.length; i++) {

            for (let j = i + 1; j < balls.length; j++) {

                const b1 = balls[i];

                const b2 = balls[j];

                const dx = b2.position.x - b1.position.x;

                const dy = b2.position.y - b1.position.y;

                const dz = b2.position.z - b1.position.z;

                const distance = Math.sqrt(dx * dx + dy * dy + dz * dz);

                const minDistance = b1.radius + b2.radius;

                if (distance < minDistance && distance > 1e-9) {

                    const nx = dx / distance;

                    const ny = dy / distance;

                    const nz = dz / distance;

                    const rvx = b2.velocity.x - b1.velocity.x;

                    const rvy = b2.velocity.y - b1.velocity.y;

                    const rvz = b2.velocity.z - b1.velocity.z;

                    const velAlongNormal = rvx * nx + rvy * ny + rvz * nz;

                    if (velAlongNormal < 0) {

                        const impulseMagnitude = -(1.0 + restitution) * velAlongNormal / ((1.0 / b1.mass) + (1.0 / b2.mass));

                        b1.velocity.x -= (impulseMagnitude / b1.mass) * nx;

                        b1.velocity.y -= (impulseMagnitude / b1.mass) * ny;

                        b1.velocity.z -= (impulseMagnitude / b1.mass) * nz;

                        b2.velocity.x += (impulseMagnitude / b2.mass) * nx;

                        b2.velocity.y += (impulseMagnitude / b2.mass) * ny;

                        b2.velocity.z += (impulseMagnitude / b2.mass) * nz;

                        const contactArm = new PhysicsVector(dx * 0.5, dy * 0.5, dz * 0.5);

                        const impulseForce1 = new PhysicsVector(

                            (impulseMagnitude / b1.mass) * nx,

                            (impulseMagnitude / b1.mass) * ny,

                            (impulseMagnitude / b1.mass) * nz

                        );

                        const torque1 = contactArm.cross(impulseForce1);

                        b1.torque.add(torque1);

                        b2.torque.sub(torque1);

                        const overlap = minDistance - distance;

                        const pushDistance = overlap * 0.5;

                        b1.position.x -= pushDistance * nx;

                        b1.position.y -= pushDistance * ny;

                        b1.position.z -= pushDistance * nz;

                        b2.position.x += pushDistance * nx;

                        b2.position.y += pushDistance * ny;

                        b2.position.z += pushDistance * nz;

                    }

                }

            }

        }

    }

    integrate(balls, dt) {

        balls.forEach(ball => {

            ball.acceleration.set(

                ball.netForce.x / ball.mass,

                ball.netForce.y / ball.mass,

                ball.netForce.z / ball.mass

            );

            ball.velocity.x += ball.acceleration.x * dt;

            ball.velocity.y += ball.acceleration.y * dt;

            ball.velocity.z += ball.acceleration.z * dt;

            if (!ball.isRopeSnapped) {

                // إلغاء أي سرعة عمودية على مستوي التأرجح (قيد الخيطين الصارم)
                ball.velocity.z = 0;

                const ropeDx = ball.position.x - ball.suspension.x;

                const ropeDy = ball.position.y - this.suspensionY;

                const planarLen = Math.sqrt(ropeDx * ropeDx + ropeDy * ropeDy);

                if (planarLen > 1e-9) {

                    const rHatX = ropeDx / planarLen;

                    const rHatY = ropeDy / planarLen;

                    // إزالة أي مركبة سرعة على طول اتجاه الشد (الحركة مماسية بحتة داخل المستوي)
                    const vRadial = ball.velocity.x * rHatX + ball.velocity.y * rHatY;

                    ball.velocity.x -= vRadial * rHatX;

                    ball.velocity.y -= vRadial * rHatY;

                }

            }

            ball.position.x += ball.velocity.x * dt;

            ball.position.y += ball.velocity.y * dt;

            ball.position.z += ball.velocity.z * dt;

            if (!ball.isRopeSnapped) {

                // إعادة تثبيت الكرة على مستوي z = suspension.z تماماً (z ثابت دوماً)
                ball.position.z = ball.suspension.z;

                const ropeDx = ball.position.x - ball.suspension.x;

                const ropeDy = ball.position.y - this.suspensionY;

                const planarLen = Math.sqrt(ropeDx * ropeDx + ropeDy * ropeDy);

                if (planarLen > 1e-9) {

                    const rHatX = ropeDx / planarLen;

                    const rHatY = ropeDy / planarLen;

                    // إعادة الضبط الدقيقة على الدائرة نصف قطرها planarRadius (وليس length)
                    ball.position.x = ball.suspension.x + rHatX * ball.planarRadius;

                    ball.position.y = this.suspensionY + rHatY * ball.planarRadius;

                }

            }

            if (ball.inertia > 0) {

                ball.angularAcceleration.set(

                    ball.torque.x / ball.inertia,

                    ball.torque.y / ball.inertia,

                    ball.torque.z / ball.inertia

                );

                ball.angularVelocity.x += ball.angularAcceleration.x * dt;

                ball.angularVelocity.y += ball.angularAcceleration.y * dt;

                ball.angularVelocity.z += ball.angularAcceleration.z * dt;

            }

        });

    }

}