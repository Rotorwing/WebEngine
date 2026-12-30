class Player extends TransformNode {
    /**
     * @param {WebEngine} engine 
     */
    constructor(engine){
        super("player");
        this.engine = engine;

        this.height = 2.3;
        this.radius = 0.45;

        this.moveVelocity = 4.5;
        this.accelerationGround = 32.0;
        this.accelerationAir = 6.5;
        this.maxAccelerationGround = 5.0;
        this.maxAccelerationAir = 2.5;

        this.jumpStrength = 2.5;

        this.camera = new FPSCamera("player_camera", engine);
        this.camera.parent = this;
        // this.camera.setPosition(0, 1.2, 0);
        this.camera.setPosition(0, this.height*0.45, 0);

        this.setPosition(0, 1.8, 0);

        engine.onBeforeRender.addListener(this.update.bind(this));


        this.physicsPlugin = this.engine.getPhysics();
        this.physicsBody = new PhysicsBody(this, PhysicsMotionType.DYNAMIC, false, this.physicsPlugin);
        this.physicsBody.disablePreStep = false;
        this.physicsShape = new PhysicsShapeCapsule(
            glMatrix.vec3.fromValues(0,-this.height/2+this.radius, 0),
            glMatrix.vec3.fromValues(0, this.height/2-this.radius, 0),
            0.45, this.physicsPlugin);
        this.physicsBody.shape = this.physicsShape;
        this.massProps = this.physicsBody.computeMassProperties();
        this.massProps.mass = 0.5;
        glMatrix.vec3.set(this.massProps.inertia, 0,0,0);
        this.physicsBody.setMassProperties(this.massProps);
        this.physicsBody.shape.material = {
            friction:0.4,
            staticFriction:0.4,
            restitution:0
        }
        this.physicsBody.setShapeMask(PHYSICS_MASKS.PLAYER);

        // this.debugMesh = new Box("PlayerDebug", this.engine, this.radius*2, this.height, this.radius*2, new StandardDeferredMaterial("playerViz", this.engine));
        // this.debugMesh.parent = this;
        // engine.addMesh(this.debugMesh);

    //     this.anchorBody = new PhysicsBody(new TransformNode(), PhysicsMotionType.STATIC, true, this.physicsPlugin);

    //     this.verticalConstraint = {
    //         type: PhysicsConstraintType.LOCK,
    //         limits:[
    //             {
    //                 axis:PhysicsConstraintAxis.ANGULAR_X,
    //                 minLimit:0,
    //                 maxLimit:0
    //             },
    //             {
    //                 axis:PhysicsConstraintAxis.ANGULAR_Z,
    //                 minLimit:0,
    //                 maxLimit:0
    //             }
    //         ],
    //         options:{
    //             pivotA: glMatrix.vec3.fromValues(0,0,0),
    //             axisA: glMatrix.vec3.fromValues(1,0,0),
    //             perpAxisA: glMatrix.vec3.fromValues(0,0,1),
    //             pivotB: glMatrix.vec3.fromValues(0,0,0),
    //             axisB: glMatrix.vec3.fromValues(1,0,0),
    //             perpAxisB: glMatrix.vec3.fromValues(0,1,0),
    //         }
    //     }

        // this.physicsBody.addConstraint(this.anchorBody, this.verticalConstraint);

        this.handNode = new TransformNode();
        this.handBody = new PhysicsBody(this.handNode, PhysicsMotionType.STATIC, true, this.physicsPlugin);
        this.handBody.disablePreStep = false;

        this.grabbedBodyConstraint = new PhysicsConstraint(
            PhysicsConstraintType.SIX_DOF,
            {
                collision: false,
            },
            [
                {
                    axis: PhysicsConstraintAxis.LINEAR_DISTANCE,
                    minLimit: 0,
                    maxLimit: 0,
                    stiffness: 35, //1000
                    damping: 3.4 //80
                }
            ],
        );

        this.holdLinearDamping = 8.0;
        this.holdAngularDamping = 4.5;
        this.holdDistance = 2.8;
        this.grabMaxDistance = 5.0;

        this.grabBoostDistance = 1.0;
        this.grabBoostForce = 250.0;
        
        this.handRaycastResult = new PhysicsRaycastResult();
        this._tmpRayVectors = {
            start: glMatrix.vec3.create(),
            end: glMatrix.vec3.create()
        }

        this.grabbedBody = null;
        this.groundBody = null;

        this.grabbedBodySavedProps = {
            angularDamping: 0,
            linearDamping: 0,
            mass: 0,
            mask: 0
        }
        this.grabbedBodyAngularDamping = 0;
        this.grabbedBodyLinearDamping = 0;
        this.grabbedBodyMask = 0;

        // this.throwStrength = 0.85;
        // this.throwMaxSpeed = 6;
        
        this.groundShapeCastResultLocal = new ShapeCastResult();
        this.groundShapeCastResultWorld = new ShapeCastResult();
        this.groundShapeCastRadius = this.radius*0.8;
        this.groundDetectionShape = new PhysicsShapeSphere(glMatrix.vec3.create(), this.groundShapeCastRadius, this.physicsPlugin);

        this.onGround = false;
        this.nearGround = false;
        this.nearGroundThreshold = this.height/2-this.groundShapeCastRadius +0.15;
        this.onGroundThreshold = this.height/2-this.groundShapeCastRadius +0.05;

        this._tmpRaycastResult = new PhysicsRaycastResult();
        this.raycasts = {
            ground:{
                start: glMatrix.vec3.fromValues(0, 0, 0),
                dir: glMatrix.vec3.fromValues(0, -this.height/2-this.nearGroundThreshold, 0),
                mask: ~PHYSICS_MASKS.PLAYER
            }
        }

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
        // let maxAcc = .0;
        let acc = this.nearGround ? this.accelerationGround : this.accelerationAir;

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
        if(velocity[1] > 0.1 && this.onGround && v0[1] < 0.02){
            // glMatrix.vec3.set(this._tmpVel, this._tmpVel[0], 5, this._tmpVel[2]);
        this.physicsBody.applyImpulse(glMatrix.vec3.fromValues(0, this.jumpStrength, 0), this.getWorldPosition());
        }

        glMatrix.vec3.scaleAndAdd(this._tmpPos, this.position, this._tmpVel, deltaTime);
        // console.log(v0[0],v0[1],v0[2]);
        // console.log(this._tmpVel[0], this._tmpVel[1], this._tmpVel[2]);

        // this.physicsBody.setTargetTransform(this._tmpPos, this.rotation);

    }

    updateHandPosition(){
        this.camera.getWorldPosition(this._tmpRayVectors.start);
        glMatrix.vec3.copy(this._tmpRayVectors.end, this.camera.getForwardVector());
        glMatrix.vec3.scaleAndAdd(this._tmpRayVectors.end, this._tmpRayVectors.start, this._tmpRayVectors.end, this.holdDistance);

        this.handNode.setPosition(this._tmpRayVectors.end);
    }

    _checkGroundContact(){
        this.getWorldPosition(this._tmpRayVectors.start);
        glMatrix.vec3.add(this._tmpRayVectors.start, this._tmpRayVectors.start, this.raycasts.ground.start);
        glMatrix.vec3.add(this._tmpRayVectors.end, this._tmpRayVectors.start, this.raycasts.ground.dir);
        this.physicsPlugin.shapeCast(
            {
                shape: this.groundDetectionShape,
                ignoreBody: this.physicsBody,
                startPosition: this._tmpRayVectors.start,
                endPosition: this._tmpRayVectors.end,
                rotation: glMatrix.quat.create(),
                shouldHitTriggers: false
            },
            this.groundShapeCastResultLocal,
            this.groundShapeCastResultWorld
        )
        const result = this.groundShapeCastResultWorld;
        // const toHit = glMatrix.vec3.create();
        // glMatrix.vec3.subtract(toHit, this.groundShapeCastResultWorld, this._tmpRayVectors.start)
        const distance = this.groundShapeCastResultWorld.hitFraction * glMatrix.vec3.length(this.raycasts.ground.dir);

        // const result = this.makeRaycast(this.raycasts.ground);
        // const distance = result.hitDistance;
        this.onGround = false;
        this.nearGround = false;
        if(result.body){
            if(distance <= this.nearGroundThreshold){
                this.nearGround = true;
            }
            if(distance <= this.onGroundThreshold){
                this.onGround = true;
            }
        }

        this.groundBody = this.groundShapeCastResultWorld.body;
        if(this.groundBody && this.groundBody == this.grabbedBody){
            this.drop();
        }
    }

    makeRaycast(config){
        // console.log(config.start, config.end, config.dir);
        this.getWorldPosition(this._tmpRayVectors.start);
        if(config.end){
            glMatrix.vec3.add(this._tmpRayVectors.end, this._tmpRayVectors.start, config.end);
            glMatrix.vec3.add(this._tmpRayVectors.start, this._tmpRayVectors.start, config.start);
        }else{
            glMatrix.vec3.add(this._tmpRayVectors.start, this._tmpRayVectors.start, config.start);
            glMatrix.vec3.add(this._tmpRayVectors.end, this._tmpRayVectors.start, config.dir);
        }
        this.physicsPlugin.raycast(this._tmpRayVectors.start, this._tmpRayVectors.end, this._tmpRaycastResult, {collideWith: config.mask ?? ~0 });
        return this._tmpRaycastResult;
    }

    grab(){
        if(this.grabbedBody){
            // console.log("Dropping");
            this.drop();
            return;
        }

        this.camera.getWorldPosition(this._tmpRayVectors.start);
        glMatrix.vec3.copy(this._tmpRayVectors.end, this.camera.getForwardVector());

        glMatrix.vec3.scaleAndAdd(this._tmpRayVectors.end, this._tmpRayVectors.start, this._tmpRayVectors.end, this.holdDistance+1);

        this.physicsPlugin.raycast(this._tmpRayVectors.start, this._tmpRayVectors.end, this.handRaycastResult, {collideWith: PHYSICS_MASKS.GRAB_RAY[0] });
        console.log(this.handRaycastResult);

        const grabbedBody = this.handRaycastResult.body;
        if(!grabbedBody){ return; }
        this.grabbedBody = grabbedBody;

        this.grabbedBodySavedProps = {
            angularDamping: grabbedBody.getAngularDamping(),
            linearDamping: grabbedBody.getLinearDamping(),
            mass: grabbedBody.getMassProperties().mass,
            mask: grabbedBody.shape.filterMembershipMask
        }

        // grabbedBody.shape.filterMembershipMask = PHYSICS_MASKS.BOX_GRABBED[0];
        grabbedBody.setAngularDamping(this.holdAngularDamping);
        grabbedBody.setLinearDamping(this.holdLinearDamping);

        let massProps = grabbedBody.getMassProperties();
        massProps.mass = massProps.mass*0.075;
        grabbedBody.setMassProperties(massProps);

        grabbedBody.setShapeMask(PHYSICS_MASKS.BOX_GRABBED);
        

        this.handBody.addConstraint(grabbedBody, this.grabbedBodyConstraint);
    }

    drop(){
        this.grabbedBody.shape.filterMembershipMask = this.grabbedBodySavedProps.mask;
        this.grabbedBody.setAngularDamping(this.grabbedBodySavedProps.angularDamping);
        this.grabbedBody.setLinearDamping(this.grabbedBodySavedProps.linearDamping);

        let massProps = this.grabbedBody.getMassProperties();
        massProps.mass = this.grabbedBodySavedProps.mass;
        this.grabbedBody.setMassProperties(massProps);

        // const releaseVelocity = this.grabbedBody.getLinearVelocity();
        // const initialSpeed = glMatrix.vec3.length(releaseVelocity);
        // const magnitude = Math.min(initialSpeed, this.throwMaxSpeed);
        // this.grabbedBody.setLinearVelocity(releaseVelocity.scale(this.throwStrength).normalize().scale(magnitude));

        this.grabbedBody.setShapeMask(PHYSICS_MASKS.BOX_DEFAULT);
        
        this.physicsPlugin.disposeConstraint(this.grabbedBodyConstraint);
        this.grabbedBody = null;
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
        this._checkGroundContact();

        // console.log(moveX, moveY, moveZ);
        this.move(moveX, moveY, moveZ);

        this.updateHandPosition();


        if(this.engine.getKeyJustPressed('e')){
            this.grab();
        }
        // if(this.engine.getMouseJustPressed('left')){
        //     this.grab();
        // }
    }
}