class Level1 extends LevelBase {
    static fileName = "level1Mesh";

    onload(nodes){

        const physicsPlugin = this.engine.getPhysics()
        // const floorNode = new TransformNode();
        // floorNode.setPosition(0, -0.2, 0);
        // const physicsBody = new PhysicsBody(floorNode, PhysicsMotionType.STATIC, true, physicsPlugin);
        // physicsBody.shape = new PhysicsShapeBox(glMatrix.vec3.create(), glMatrix.quat.create(), glMatrix.vec3.fromValues(20,0.5,20), physicsPlugin);

        this._addToScene(nodes, this.engine);

        for (let node of nodes){
            if(node.name === 'Plane.001' || node.name === 'Floor' || node.name === 'Roof'){
                const wallPhysicsBody = new PhysicsBody(node, PhysicsMotionType.STATIC, true, physicsPlugin);
                wallPhysicsBody.shape = new PhysicsShapeMesh(node, physicsPlugin);
                wallPhysicsBody.setShapeMask(PHYSICS_MASKS.STATIC);
            }
        }

        /** @type {ButtonEntity} */
        const button = this.getEntity("button");
        /** @type {DoorEntity} */
        const exitDoor = this.getEntity("door");

        button.pressedEvent.addListener(()=>{
            exitDoor.open();
        })
        button.releasedEvent.addListener(()=>{
            exitDoor.close();
        })
    }
}