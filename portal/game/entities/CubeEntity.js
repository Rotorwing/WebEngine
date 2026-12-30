class CubeEntity extends EntityBase {
    static fileName = "cubeMesh";
    static rootName = "Cube_r1";


    constructor(engine, name, initPhysics=true){
        super(engine, name, initPhysics);
    }
    initPhysics(){

        const physicsPlugin = this.engine.getPhysics()
        this.physicsBody = new PhysicsBody(this.root, PhysicsMotionType.DYNAMIC, false, physicsPlugin);
        this.physicsShape = new PhysicsShapeBox(glMatrix.vec3.create(), glMatrix.quat.create(), glMatrix.vec3.fromValues(1.1,1.1,1.1), physicsPlugin);
        this.physicsBody.shape = this.physicsShape;
        const massProps = this.physicsBody.computeMassProperties();
        massProps.mass = 2.5;
        this.physicsBody.setMassProperties(massProps);
        this.physicsBody.shape.material = {
            friction:0.45,
            staticFriction:0.45,
            restitution:0.2
        }

        this.physicsBody.setShapeMask(PHYSICS_MASKS.BOX_DEFAULT);

    }

    static onLoad(){
        this.srcRootNode.scale = glMatrix.vec3.fromValues(0.55,0.55,0.55);
    }
}