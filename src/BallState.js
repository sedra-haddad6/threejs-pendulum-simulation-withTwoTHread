import { PhysicsVector } from './PhysicsVector.js';

export class BallState {

    // stringSeparation (a): نصف المسافة بين نقطتي تعليق الخيطين (شكل V)
    // القيمة الافتراضية 0.4 تطابق مواقع القضبان الأفقية z=+0.4 و z=-0.4
    // الموجودة أصلاً في هيكل SimulationScene (زوج القضبان العلوية)
    constructor(index, mass, radius, length, suspensionPoint, stringSeparation = 0.4) {

        this.index = index;

        this.mass = mass;

        this.radius = radius;

        // length = طول كل خيط من الخيطين على حدة (L)، وليس نصف قطر حركة الكرة الفعلي
        this.length = length;

        this.stringSeparation = stringSeparation;

        // نصف قطر الدائرة التي تتحرك عليها الكرة فعلياً ضمن مستوي التأرجح (R = sqrt(L² - a²))
        // مشتقّ هندسياً من تقاطع كرتين نصف قطرهما L حول نقطتي تعليق متناظرتين حول نفس مستوي z
        // بفارق stringSeparation بينهما (راجع الشرح الرياضي المرفق في الرسالة)
        this.planarRadius = Math.sqrt(Math.max(0, length * length - stringSeparation * stringSeparation));

        // suspension: مركز التعليق الأفقي (منتصف المسافة بين نقطتي الخيطين)
        this.suspension = suspensionPoint;

        this.position = new PhysicsVector();

        this.velocity = new PhysicsVector();

        this.acceleration = new PhysicsVector();

        this.netForce = new PhysicsVector();

        // العزم الدوراني والسرعة الزاوية

        this.angularVelocity = new PhysicsVector();

        this.angularAcceleration = new PhysicsVector();

        this.torque = new PhysicsVector();

        // لحظة القصور الذاتي (Moment of Inertia) لكرة صلبة متجانسة: I = (2/5) m r²

        this.inertia = (2 / 5) * mass * radius * radius;

        this.isRopeSnapped = false;

        this.isPunctured = false;

        this.initialMass = mass;

        // معامل السحب (Cd) خاصية شكل الكرة نفسها (كرة ملساء تقريباً)

        this.dragCoefficient = 0.47;

    }

    // نصف قطر الكرة يتقلص مع تناقص الكتلة (كرة مثقوبة) بافتراض كثافة ثابتة للمادة
    updatePuncturedState(dt) {

        if (this.isPunctured && this.mass > 0.05) {

            this.mass -= 0.05 * dt;

            this.mass = Math.max(this.mass, 0.01);

            this.inertia = (2 / 5) * this.mass * this.radius * this.radius;

        }

    }

    resetForces() {

        this.netForce.set(0, 0, 0);

        this.torque.set(0, 0, 0);

    }

}