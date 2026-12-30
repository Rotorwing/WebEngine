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

        const portal1 = new PortalEntity(this.engine, "portal1", [0.8,0.6,0.2], false);
        const portal2 = new PortalEntity(this.engine, "portal2", [0.2,0.3,0.9], false);

        portal1.setRotation(glMatrix.quat.fromEuler(glMatrix.quat.create(),-90,90,0));
        portal1.setPosition(8.5,1.8,1);

        portal2.setRotation(glMatrix.quat.fromEuler(glMatrix.quat.create(),-90,0,0));
        portal2.setPosition(5.5,1.8,2.5);

        portal1.setPair(portal2);

        portal1.addToScene(this.engine);
        portal2.addToScene(this.engine);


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