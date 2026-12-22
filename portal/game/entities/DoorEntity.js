class DoorEntity extends EntityBase {
    static fileName = "doorMesh";
    static rootName = "DoorRoot";

    static DOOR_STATES = Object.freeze({
        CLOSED:0,
        OPEN:1,
        PARTIAL:2
    });

    static STATE_THRESHOLD = 0.01;
    static OPEN_LIMIT = 1.7;

    constructor(engine, name, initPhysics=true){
        super(engine, name, initPhysics);
        this.openedEvent = new Observable();
        this.closedEvent = new Observable();

        this.frameMesh = undefined;
        this.leftDoorMesh = undefined;
        this.rightDoorMesh = undefined;

        this.frameBody = undefined;
        this.leftDoorBody = undefined;
        this.rightDoorBody = undefined;

        this.desiredState = DoorEntity.DOOR_STATES.CLOSED;
        this.currentState = DoorEntity.DOOR_STATES.CLOSED;
        this.lastState = DoorEntity.DOOR_STATES.CLOSED;


        // this.root.setPosition(this.root.position[0], this.root.position[1], this.root.position[3]-2);

        this.leftDoorConstraint = new PhysicsConstraint(
            PhysicsConstraintType.SIX_DOF,
            {
                collision: false,
                axisA: glMatrix.vec3.fromValues(0,0,1),
                axisB: glMatrix.vec3.fromValues(1,0,0),
                perpAxisA: glMatrix.vec3.fromValues(1,0,0),
                perpAxisB: glMatrix.vec3.fromValues(0,0,1),
            },
            [
                {minLimit: 0, maxLimit: 0,axis: PhysicsConstraintAxis.ANGULAR_X},
                {minLimit: 0, maxLimit: 0,axis: PhysicsConstraintAxis.ANGULAR_Y},
                {minLimit: 0, maxLimit: 0,axis: PhysicsConstraintAxis.ANGULAR_Z},
                {
                    minLimit: -DoorEntity.OPEN_LIMIT,
                    maxLimit: 0,
                    axis: PhysicsConstraintAxis.LINEAR_Y
                },
                {minLimit: 0, maxLimit: 0,axis: PhysicsConstraintAxis.LINEAR_X},
                {minLimit: 0, maxLimit: 0,axis: PhysicsConstraintAxis.LINEAR_Z},
            ]
        );
        this.rightDoorConstraint = new PhysicsConstraint(
            PhysicsConstraintType.SIX_DOF,
            this.leftDoorConstraint.options,
            [
                {minLimit: 0, maxLimit: 0,axis: PhysicsConstraintAxis.ANGULAR_X},
                {minLimit: 0, maxLimit: 0,axis: PhysicsConstraintAxis.ANGULAR_Y},
                {minLimit: 0, maxLimit: 0,axis: PhysicsConstraintAxis.ANGULAR_Z},
                {
                    minLimit: 0,
                    maxLimit: DoorEntity.OPEN_LIMIT,
                    axis: PhysicsConstraintAxis.LINEAR_Y
                },
                {minLimit: 0, maxLimit: 0,axis: PhysicsConstraintAxis.LINEAR_X},
                {minLimit: 0, maxLimit: 0,axis: PhysicsConstraintAxis.LINEAR_Z},
            ]
        );

        for(let child of this.nodes){
            // console.log(child.name)
            if(child.name.includes("frame")){
                this.frameMesh = child;
            }
            if(child.name.includes("l_door")){
                this.leftDoorMesh = child;
                this.leftDoorMesh.parent = this.root;
            }
            if(child.name.includes("r_door")){
                this.rightDoorMesh = child;
                this.rightDoorMesh.parent = this.root;
            }
        }

        engine.onBeforeRender.addListener(()=>{
            this._update();
        });

        this.doorPower = 160;//1.8;
        this.doorMass = 7;
        this.doorDamping = 4.5;
    }

    initPhysics(){
        // console.log(this.leftDoorMesh, this.leftDoorBody);
        // console.log(this.rightDoorMesh, this.rightDoorBody);
        const physicsPlugin = this.engine.getPhysics();
        this.anchorBody = new PhysicsBody(this.root, PhysicsMotionType.STATIC, true, physicsPlugin);

        this.initFramePhysics(physicsPlugin);
        this.initDoorPhysics(physicsPlugin);

        this.anchorBody.addConstraint(this.leftDoorBody, this.leftDoorConstraint);
        this.anchorBody.addConstraint(this.rightDoorBody, this.rightDoorConstraint);

        this.anchorBody.disablePreStep=false;
        // this.frameBody.disablePreStep=false;
        // this.leftDoorBody.disablePreStep=false;
        // this.rightDoorBody.disablePreStep=false;

    }

    initFramePhysics(physicsPlugin){
        this.frameBody = new PhysicsBody(this.frameMesh, PhysicsMotionType.STATIC, true, physicsPlugin);
        this.frameBody.shape =  new PhysicsShapeMesh(this.frameMesh, physicsPlugin);

        this.frameBody.setShapeMask(PHYSICS_MASKS.STATIC);
    }

    initDoorPhysics(physicsPlugin, doorMesh){
        this.leftDoorBody = new PhysicsBody(this.leftDoorMesh, PhysicsMotionType.STATIC, true, physicsPlugin);
        this.rightDoorBody = new PhysicsBody(this.rightDoorMesh, PhysicsMotionType.STATIC, true, physicsPlugin);
        let doorSize = glMatrix.vec3.fromValues(2.17,3.75,0.25);

        this.leftDoorBody.shape = new PhysicsShapeBox(glMatrix.vec3.fromValues(-1.085,1.9,0), glMatrix.quat.create(), doorSize, physicsPlugin);
        this.rightDoorBody.shape = new PhysicsShapeBox(glMatrix.vec3.fromValues(1.085,1.8,0), glMatrix.quat.create(), doorSize, physicsPlugin);
        // this.leftDoorBody.shape = new PhysicsShapeMesh(this.leftDoorMesh, physicsPlugin);
        // this.rightDoorBody.shape = new PhysicsShapeMesh(this.rightDoorMesh, physicsPlugin);

        // let b = new Box("debug-door", this.engine, doorSize[0], doorSize[1], doorSize[2], new StandardDeferredMaterial('db', this.engine));
        // b.parent = this.leftDoorMesh;
        // b.position = glMatrix.vec3.fromValues(-1.085,1.8,0);
        // this.engine.addMesh(b);


        this.setDoorPhysicsProps(this.leftDoorBody);
        this.setDoorPhysicsProps(this.rightDoorBody);
        
    }
    setDoorPhysicsProps(doorBody){
        const massProps = doorBody.computeMassProperties();
        massProps.mass = this.doorMass;
        glMatrix.vec3.set(massProps.inertia, 0,0,0);
        doorBody.setMassProperties(massProps);
        doorBody.shape.material = {
            friction:0.55,
            staticFriction:0.55,
            restitution:0.0
        }

        doorBody.setLinearDamping(this.doorDamping);
        doorBody.setAngularDamping(30);
        

        doorBody.setShapeMask(PHYSICS_MASKS.DOOR);
    }

    _lockDoors(){
        this.leftDoorBody.setMotionType(PhysicsMotionType.STATIC);
        this.rightDoorBody.setMotionType(PhysicsMotionType.STATIC);
        this.rightDoorBody.disablePreStep=false;
        this.leftDoorBody.disablePreStep=false;
    }
    _unlockDoors(){
        this.leftDoorBody.setMotionType(PhysicsMotionType.DYNAMIC);
        this.rightDoorBody.setMotionType(PhysicsMotionType.DYNAMIC);
        this.rightDoorBody.disablePreStep=true;
        this.leftDoorBody.disablePreStep=true;
    }
    _lockOpen(){
        this._lockDoors();
        this.leftDoorMesh.setPosition(-DoorEntity.OPEN_LIMIT,0,0);
        this.rightDoorMesh.setPosition(DoorEntity.OPEN_LIMIT,0,0);
    }
    _lockClosed(){
        this._lockDoors();
        this.leftDoorMesh.setPosition(0,0,0);
        this.rightDoorMesh.setPosition(0,0,0);
    }

    isClosed(){
        return ( this.leftDoorMesh.position[0] > -DoorEntity.STATE_THRESHOLD ) &&
               ( this.rightDoorMesh.position[0] < DoorEntity.STATE_THRESHOLD );
    }
    isFullyOpen(){
        return ( this.leftDoorMesh.position[0] < -(DoorEntity.OPEN_LIMIT - DoorEntity.STATE_THRESHOLD) ) &&
               ( this.rightDoorMesh.position[0] > (DoorEntity.OPEN_LIMIT - DoorEntity.STATE_THRESHOLD) );
    }
    getState(){
        if(this.isClosed()){
            return DoorEntity.DOOR_STATES.CLOSED;
        }
        if(this.isFullyOpen()){
            return DoorEntity.DOOR_STATES.OPEN;
        }
        return DoorEntity.DOOR_STATES.PARTIAL;
    }
    open(){
        if(!this.isFullyOpen()){
            this.desiredState = DoorEntity.DOOR_STATES.OPEN;
            this._unlockDoors();
            this.leftDoorBody.setLinearVelocity(glMatrix.vec3.create());
            this.rightDoorBody.setLinearVelocity(glMatrix.vec3.create());
        }
    }
    close(){
        if(!this.isClosed()){
            this.desiredState = DoorEntity.DOOR_STATES.CLOSED;
            this._unlockDoors();
            this.leftDoorBody.setLinearVelocity(glMatrix.vec3.create());
            this.rightDoorBody.setLinearVelocity(glMatrix.vec3.create());
        }
    }

    _update(){
        this.lastState = this.currentState;
        this.currentState = this.getState();
        if(
            this.currentState == DoorEntity.DOOR_STATES.CLOSED &&
            this.lastState != DoorEntity.DOOR_STATES.CLOSED &&
            this.desiredState == DoorEntity.DOOR_STATES.CLOSED
        ){
            this._lockClosed();
            this.closedEvent.trigger();
        }
        else if(
            this.currentState == DoorEntity.DOOR_STATES.OPEN &&
            this.lastState != DoorEntity.DOOR_STATES.OPEN &&
            this.desiredState == DoorEntity.DOOR_STATES.OPEN
        ){
            this._lockOpen();
            this.openedEvent.trigger();
        }

        if(this.currentState != this.desiredState){
            let deltaTime = this.engine.getDeltaTime()*0.001;

            if(this.desiredState == DoorEntity.DOOR_STATES.CLOSED){
                let currentProgress = Math.max(-this.leftDoorMesh.position[0], this.rightDoorMesh.position[0]);
                if(-this.leftDoorMesh.position[0] < currentProgress-0.02){
                    this.leftDoorMesh.setPosition(-(currentProgress-0.02),0,0);
                }
                if(this.rightDoorMesh.position[0] < currentProgress-0.02){
                    this.rightDoorMesh.setPosition((currentProgress-0.02),0,0);
                }

                let progress = this.doorPower * deltaTime;
                let impulse = glMatrix.vec3.fromValues(progress,0,0);
                glMatrix.vec3.transformQuat(impulse, impulse, this.root.getWorldRotation());

                this.leftDoorBody.applyImpulse(impulse, this.leftDoorMesh.getWorldPosition());

                glMatrix.vec3.scale(impulse, impulse, -1);
                this.rightDoorBody.applyImpulse(impulse, this.rightDoorMesh.getWorldPosition());

            }

            if(this.desiredState == DoorEntity.DOOR_STATES.OPEN){
                let currentProgress = Math.min(-this.leftDoorMesh.position[0], this.rightDoorMesh.position[0]);
                // console.log(currentProgress);
                if(-this.leftDoorMesh.position[0] > currentProgress+0.01){
                    this.leftDoorMesh.setPosition(-(currentProgress+0.01),0,0);
                }
                if(this.rightDoorMesh.position[0] > currentProgress+0.01){
                    this.rightDoorMesh.setPosition((currentProgress+0.01),0,0);
                }

                let progress = this.doorPower * deltaTime;
                let impulse = glMatrix.vec3.fromValues(-progress,0,0);
                glMatrix.vec3.transformQuat(impulse, impulse, this.root.getWorldRotation());
                
                this.leftDoorBody.applyImpulse(impulse, this.leftDoorMesh.getWorldPosition());

                glMatrix.vec3.scale(impulse, impulse, -1);
                this.rightDoorBody.applyImpulse(impulse, this.rightDoorMesh.getWorldPosition());
            }
        }

    }

    
}