class Player extends TransformNode {
    constructor(engine){
        super("player");
        this.engine = engine;
        this.camera = new FPSCamera("player_camera", engine);
        this.camera.parent = this;

        engine.onBeforeRender.addListener(this.update.bind(this));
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

        glMatrix.vec3.add(this.position, this.position, moveVector);
        // console.log(forward[0], forward[1], forward[2]);
        this.dirtyTransform();
    }

    update(){
        let moveX = 0;
        let moveY = 0;
        let moveZ = 0;

        if(this.engine.getKeyIsDown('w')){ moveY ++; }
        if(this.engine.getKeyIsDown('a')){ moveX --; }
        if(this.engine.getKeyIsDown('s')){ moveY --; }
        if(this.engine.getKeyIsDown('d')){ moveX ++; }
        if(this.engine.getKeyIsDown('q')){ moveZ --; }
        if(this.engine.getKeyIsDown('e')){ moveZ ++; }

        moveX *= 0.1;
        moveY *= 0.1;
        moveZ *= 0.1;

        // console.log(moveX, moveY, moveZ);
        this.move(moveX, moveY, moveZ);
    }
}