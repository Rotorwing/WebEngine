class HavokPlugin {
    constructor(havok){
        this._havok = havok;

        this._gravity = glMatrix.vec3.fromValues(0, -9.8, 0);

        this._maxLinearVelocity = 1000;
        this._maAngularVelocity = 1000;


        this._world = this._createWorld();

        this._physicsBodies = [];
    }

    _createWorld(origin, gravity){
        origin = origin ?? glMatrix.vec3.create();
        gravity = gravity ?? this._gravity;

        const hk_world = this._havok._hknp.HP_World_Create()[1];

        this._havok.HP_World_SetGravity(hk_world, gravity);
        this._havok.HP_World_SetSpeedLimit(hk_world, this._maxLinearVelocity, this._maAngularVelocity);

        return new PhysicsWorld(hk_world, origin, gravity);
    }

    initBody(body, motionType, position, orientation){
        body._pluginData = new PhysicsBodyPluginData(this._havok.HP_Body_Create()[1]);

        this._internalSetMotionType(body._pluginData, motionType);

        const newPosition = glMatrix.vec3.create();
        glMatrix.vec3.subtract(transform, newPosition, world.origin);
        const transform = [newPosition, orientation];

        this._havok.HP_Body_SetQTransform(body._pluginData.hpBodyId, transform);
        this._havok.HP_World_AddBody(worldRegion.world, body._pluginData.hpBodyId, body.startAsleep);
        this._bodies.set(body._pluginData.hpBodyId[0], { body: body, index: 0 });
    }

    step(deltaTime){
        for (const physicsBody of this._physicsBodies) {
            if (physicsBody.disablePreStep) {
                continue;
            }
            this.setPhysicsBodyTransformation(physicsBody, physicsBody.transformNode);
        }

        this._havok.HP_World_SetIdealStepTime(this._world, deltaTime);
        this._havok.HP_World_Step(this._world, deltaTime);

        for (const physicsBody of this._physicsBodies) {
            if (!physicsBody.disableSync) {
                this.sync(physicsBody);
            }
        }

        this._notifyCollisions(this._world);
        this._notifyTriggers(this._world);

    }
}

class PhysicsWorld {
    constructor(hk_world, origin, gravity){
        this.world = kh_world;
        this.origin = glMatrix.vec3.clone(origin);
        this.gravity = glMatrix.vec3.clone(gravity);
    }
}


const PhysicsMotionType = Object.freeze({
    STATIC: 0,
    ANIMATED: 1,
    DYNAMIC : 2,
});

const PhysicsPrestepType = Object.freeze({
    DISABLED: 0,
    TELEPORT: 1,
    ACTION : 2,
});

const PhysicsActivationControl = Object.freeze({
    SIMULATION_CONTROLLED: 0,
    ALWAYS_ACTIVE: 1,
    ALWAYS_INACTIVE : 2,
});