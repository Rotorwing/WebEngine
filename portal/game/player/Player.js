class Player extends TransformNode {
    /**
     * @param {WebEngine} engine 
     */
    constructor(engine){
        super("player");
        this.engine = engine;

        this.height = 2.8;
        this.radius = 0.45;

        this.moveVelocity = 5.0;
        this.accelerationGround = 5.0;
        this.accelerationAir = 1.5;
        this.maxAccelerationGround = 5.0;
        this.maxAccelerationAir = 1.5;

        this.camera = new FPSCamera("player_camera", engine);
        this.camera.parent = this;
        // this.camera.setPosition(0, 1.2, 0);
        this.camera.setPosition(0, this.height*0.45, 0);

        this.setPosition(0, 1.8, 0);

        engine.onBeforeRender.addListener(this.update.bind(this));


        const physicsPlugin = this.engine.getPhysics();
        this.physicsBody = new PhysicsBody(this, PhysicsMotionType.DYNAMIC, false, physicsPlugin);
        this.physicsBody.disablePreStep = false;
        this.physicsShape = new PhysicsShapeCapsule(
            glMatrix.vec3.fromValues(0,-this.height/2+this.radius, 0),
            glMatrix.vec3.fromValues(0, this.height/2-this.radius, 0),
            0.45, physicsPlugin);
        this.physicsBody.shape = this.physicsShape;
        this.massProps = this.physicsBody.computeMassProperties();
        this.massProps.mass = 1000;
        glMatrix.vec3.set(this.massProps.inertia, 0,0,0);
        this.physicsBody.setMassProperties(this.massProps);

        this.debugMesh = new Box("PlayerDebug", this.engine, this.radius*2, this.height, this.radius*2, new StandardDeferredMaterial("playerViz", this.engine));
        this.debugMesh.parent = this;
        engine.addMesh(this.debugMesh);

        this.anchorBody = new PhysicsBody(new TransformNode(), PhysicsMotionType.STATIC, true, physicsPlugin);

        this.verticalConstraint = {
            type: PhysicsConstraintType.LOCK,
            limits:[
                {
                    axis:PhysicsConstraintAxis.ANGULAR_X,
                    minLimit:0,
                    maxLimit:0
                },
                {
                    axis:PhysicsConstraintAxis.ANGULAR_Z,
                    minLimit:0,
                    maxLimit:0
                }
            ],
            options:{
                pivotA: glMatrix.vec3.fromValues(0,0,0),
                axisA: glMatrix.vec3.fromValues(1,0,0),
                perpAxisA: glMatrix.vec3.fromValues(0,0,1),
                pivotB: glMatrix.vec3.fromValues(0,0,0),
                axisB: glMatrix.vec3.fromValues(1,0,0),
                perpAxisB: glMatrix.vec3.fromValues(0,1,0),
            }
        }

        // this.physicsBody.addConstraint(this.anchorBody, this.verticalConstraint);

        this.expectedVelocity = glMatrix.vec3.create();
        this._tmpError = glMatrix.vec3.create();
        this._tmpAcc = glMatrix.vec3.create();
        this._tmpVel = glMatrix.vec3.create();
        this._tmpPos = glMatrix.vec3.create();

        this._CG = glMatrix.vec3.create();
        this._vertical = glMatrix.quat.create();
    }

    bindMouseEvents(canvas){
        this.camera.bindMouseEvents(canvas);
    }

    getFacingVector(){
        return this.camera.forward;
    }

    move(x, y, z){
        const forward = this.camera.getForwardVector();
        const right = this.camera.getRightVector();
        const up = glMatrix.vec3.fromValues(0,1,0);
        // console.log(forward, right, up);
        glMatrix.vec3.set(forward, forward[0], 0, forward[2]);
        glMatrix.vec3.normalize(forward, forward);

        const moveVector = glMatrix.vec3.create();

        glMatrix.vec3.scaleAndAdd(moveVector, moveVector, forward, y);
        glMatrix.vec3.scaleAndAdd(moveVector, moveVector, right, x);
        glMatrix.vec3.scaleAndAdd(moveVector, moveVector, up, z);


        glMatrix.vec3.scale(moveVector, moveVector, this.moveVelocity);

        // glMatrix.vec3.add(this.position, this.position, moveVector);

        this.targetVelocity(moveVector);

        // console.log(forward[0], forward[1], forward[2]);
        this.dirtyTransform();
    }

    targetVelocity(velocity){
        // const v0 = this.physicsBody.getLinearVelocity();
        // const error = glMatrix.vec3.create();
        // glMatrix.vec3.subtract(error, velocity, v0);
        // glMatrix.vec3.scale(error, error, 500.0);
        // console.log(error[0], error[1], error[2]);
        // this.physicsBody.applyImpulse(error, this._CG);

        // this.physicsBody.setLinearDamping(0.1);


        // const out = glMatrix.vec3.fromValues(velocity[0]*20, v0[1], velocity[2]*20);

        // // glMatrix.vec3.scale(error, velocity, 10.0);
        // this.physicsBody.setLinearVelocity(out);
        // this.physicsBody.applyImpulse(glMatrix.vec3.fromValues(0, 500*(velocity[1]>0.1), 0), this._CG);

        // const gravity = this.physicsBody._physicsPlugin._gravity[1]*this.engine.getDeltaTime()*0.001;
        // const out = glMatrix.vec3.fromValues(velocity[0]*0.3, gravity, velocity[2]*0.3);
        // glMatrix.vec3.add(out, out, this.position);
        // this.physicsBody.setTargetTransform(out, this.rotation);


        const v0 = this.physicsBody.getLinearVelocity();
        this.setRotation(this._vertical);
        let maxAcc = .0;
        let acc = 30.0;
        let deltaTime = this.engine.getDeltaTime()*0.001;
        
        glMatrix.vec3.subtract(this._tmpError, velocity, v0);
        // glMatrix.vec3.set(this._tmpError,
        //     Math.min(Math.max(this._tmpError[0], -maxAcc), maxAcc),
        //     Math.min(Math.max(this._tmpError[1], -maxAcc), maxAcc),
        //     Math.min(Math.max(this._tmpError[1], -maxAcc), maxAcc)
        // )
        const errorLength = glMatrix.vec3.length(this._tmpError);
        glMatrix.vec3.normalize(this._tmpError, this._tmpError);
        let accScale = deltaTime * acc;
        accScale = Math.min(accScale, errorLength);
        // accScale = 0.5;
        glMatrix.vec3.scale(this._tmpAcc, this._tmpError, accScale);
        // glMatrix.vec3.set(this._tmpError,
        //     Math.min(Math.max(this._tmpError[0], -maxAcc), maxAcc),
        //     Math.min(Math.max(this._tmpError[1], -maxAcc), maxAcc),
        //     Math.min(Math.max(this._tmpError[1], -maxAcc), maxAcc)
        // )
        // glMatrix.vec3.scaleAndAdd(this._tmpAcc, this._tmpAcc, this.physicsBody._physicsPlugin._gravity, deltaTime);
        if(!this.onGround){
            glMatrix.vec3.set(this._tmpAcc, this._tmpAcc[0], 0, this._tmpAcc[2]);
        }
        glMatrix.vec3.add(this._tmpVel, v0, this._tmpAcc);

        
        glMatrix.vec3.scale(this._tmpAcc, this._tmpAcc, this.massProps.mass);
        this.physicsBody.applyImpulse(this._tmpAcc, this.getWorldPosition());

        glMatrix.vec3.scaleAndAdd(this._tmpVel, this._tmpVel, this.physicsBody._physicsPlugin._gravity, deltaTime);
        // glMatrix.vec3.copy(this._tmpVel, velocity);
        // glMatrix.vec3.max(this._tmpVel, this._tmpVel, glMatrix.vec3.fromValues(-Infinity,velocity[1]*30,-Infinity));
        if(velocity[1] > 0.1){//} && this.onGround){
            // glMatrix.vec3.set(this._tmpVel, this._tmpVel[0], 5, this._tmpVel[2]);
        this.physicsBody.applyImpulse(glMatrix.vec3.fromValues(0, 1000, 0), this.getWorldPosition());
        }

        glMatrix.vec3.scaleAndAdd(this._tmpPos, this.position, this._tmpVel, deltaTime);
        // console.log(v0[0],v0[1],v0[2]);
        // console.log(this._tmpVel[0], this._tmpVel[1], this._tmpVel[2]);

        // this.physicsBody.setTargetTransform(this._tmpPos, this.rotation);

    }

    update(){
        let moveX = 0;
        let moveY = 0;
        let moveZ = 0;

        if(this.engine.getKeyIsDown('w')){ moveY ++; }
        if(this.engine.getKeyIsDown('a')){ moveX --; }
        if(this.engine.getKeyIsDown('s')){ moveY --; }
        if(this.engine.getKeyIsDown('d')){ moveX ++; }
        // if(this.engine.getKeyIsDown('q')){ moveZ --; }
        // if(this.engine.getKeyIsDown('e')){ moveZ ++; }
        if(this.engine.getKeyIsDown(' ')){ moveZ ++; }

        // moveX *= 0.1;
        // moveY *= 0.1;
        // moveZ *= 0.1;

        // console.log(moveX, moveY, moveZ);
        this.move(moveX, moveY, moveZ);
    }
}