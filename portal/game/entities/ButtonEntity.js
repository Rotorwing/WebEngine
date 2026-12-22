class ButtonEntity extends EntityBase {
    static fileName = "buttonMesh";
    static rootName = "Button Base_r1";

    static MAX_DEPRESSION_POSITION = 0.22;
    static MAX_EXTENSION_POSITION = 0.33;
    static TRIGGER_THRESHOLD = 0.30;

    static onload(){
        
    }

    constructor(engine, name, initPhysics=true){
        super(engine, name, initPhysics);
        this.pressedEvent = new Observable();
        this.releasedEvent = new Observable();

        this.wasPressed = false;


        this.baseColliderNode = null;
        this.buttonNode = null;

        this.baseColliderBody = null;
        this.buttonBody = null;


        for(let child of this.root.children){
            if(child.name.includes("Collider")){
                this.baseColliderNode = child;
                // this.baseColliderNode.setPosition(0, 1.5, 0);
            }
            if(child.name.includes("Button Surface")){
                this.buttonNode = child;
            }
        }
        
        engine.onBeforeRender.addListener(()=>{
            this._update();
        });

        this.buttonConstraint = new PhysicsConstraint(
            PhysicsConstraintType.SIX_DOF,
            {
                collision: false,
                axisA: glMatrix.vec3.fromValues(0,0,1),
                axisB: glMatrix.vec3.fromValues(0,0,1),
                perpAxisA: glMatrix.vec3.fromValues(1,0,0),
                perpAxisB: glMatrix.vec3.fromValues(1,0,0),
            },
            [
                {minLimit: 0, maxLimit: 0,axis: PhysicsConstraintAxis.ANGULAR_X},
                {minLimit: 0, maxLimit: 0,axis: PhysicsConstraintAxis.ANGULAR_Y},
                {minLimit: 0, maxLimit: 0,axis: PhysicsConstraintAxis.ANGULAR_Z},
                {minLimit: 0, maxLimit: 0,axis: PhysicsConstraintAxis.LINEAR_X},
                {minLimit: 0, maxLimit: 0,axis: PhysicsConstraintAxis.LINEAR_Y},
                // {minLimit: 0, maxLimit: 0,axis: PhysicsConstraintAxis.LINEAR_Y},
                {
                    maxLimit: -ButtonEntity.MAX_DEPRESSION_POSITION,
                    minLimit: -ButtonEntity.MAX_EXTENSION_POSITION,
                    axis: PhysicsConstraintAxis.LINEAR_Z,
                },
                {
                    axis: PhysicsConstraintAxis.LINEAR_DISTANCE,
                    minLimit: 0.45, //this.maxDepressionPosition,
                    maxLimit: 0.45,//this.maxExtensionPosition,
                    stiffness: 8,
                    damping: 0.1
                },
            ]
        )
    }

    initPhysics(){
        const physicsPlugin = this.engine.getPhysics()
        this.initBasePhysics(physicsPlugin);
        this.initButtonPhysics(physicsPlugin);

        this.buttonBody.addConstraint(this.baseColliderBody, this.buttonConstraint);

    }

    initBasePhysics(physicsPlugin){
        this.baseColliderBody = new PhysicsBody(this.baseColliderNode, PhysicsMotionType.STATIC, false, physicsPlugin);
        this.baseColliderBody.shape = new PhysicsShapeMesh(this.baseColliderNode, physicsPlugin);
        
        // const massProps = this.baseColliderBody.computeMassProperties();
        // massProps.mass = 1.1;
        // this.baseColliderBody.setMassProperties(massProps);

        this.baseColliderBody.shape.material = {
            friction:0.45,
            staticFriction:0.45,
            restitution:0.1
        }

        this.baseColliderBody.setShapeMask(PHYSICS_MASKS.BUTTON);
    }

    initButtonPhysics(physicsPlugin){
        console.log('BUTTON:', this.buttonNode)
        this.buttonBody = new PhysicsBody(this.buttonNode, PhysicsMotionType.DYNAMIC, false, physicsPlugin);
        this.buttonBody.shape = new PhysicsShapeCylinder(
            glMatrix.vec3.fromValues(0.0,-0.1,0.0),
            glMatrix.vec3.fromValues(0.0,0.1,0.0),
            1.0,
            physicsPlugin
        )
        
        const massProps = this.buttonBody.computeMassProperties();
        massProps.mass = 0.1;
        glMatrix.vec3.set(massProps.inertia, 0,0,0);
        this.buttonBody.setMassProperties(massProps);
        this.buttonBody.shape.material = {
            friction:0.55,
            staticFriction:0.55,
            restitution:0.0
        }

        this.buttonBody.setLinearDamping(5.5);
        this.buttonBody.setAngularDamping(30);

        this.buttonBody.setShapeMask(PHYSICS_MASKS.BOX_DEFAULT);
    }

    _update(){
        const isPressed = this.isPressed();
        if(isPressed && !this.wasPressed){
            // Button was just pressed
            this.pressedEvent.trigger();
        }else if(!isPressed && this.wasPressed){
            // Button was just released
            this.releasedEvent.trigger();
        }
        this.wasPressed = isPressed;
    }

    isPressed(){
        // if(!this.buttonNode) return false;
        const currentPos = this.buttonNode.position[1];
        return currentPos <= ButtonEntity.TRIGGER_THRESHOLD;
    }
}