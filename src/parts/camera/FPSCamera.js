class FPSCamera extends Camera {
    constructor(name, engine) {
        super(name);
        this.engine = engine;
        this.canvas = null;
        this.sensitivity = {x:0.2, y:0.2};

        this._rotationX = 0;
        this._rotationY = 0;

        this._updatePosition();

        this.moveCallback = this.mouseMove.bind(this);
    }

    setCameraRotation(x, y){
        this._rotationX = x;
        this._rotationY = y;
        this._updatePosition();
    }

    _updatePosition() {
        glMatrix.quat.fromEuler(this.rotation, this._rotationX/Math.PI*180, this._rotationY/Math.PI*180, 0, 'zyx');
        this.dirtyTransform();
    }

    mouseMove(e){
        const movementX = e.movementX ||
            e.mozMovementX ||
            e.webkitMovementX ||
            0;

        const movementY = e.movementY ||
            e.mozMovementY ||
            e.webkitMovementY ||
            0;

        this._rotationY -= movementX * this.sensitivity.x * this.engine.getDeltaTime() / this.engine.getRenderWidth();
        this._rotationX -= movementY * this.sensitivity.y * this.engine.getDeltaTime() / this.engine.getRenderHeight();

        this._rotationX = Math.min(Math.max(-1.5, this._rotationX), 1);

        // console.log(this._rotationX, this._rotationY);
        this._updatePosition();
    }

    changeCallback(e){
        if (document.pointerLockElement === this.canvas ||
            document.mozPointerLockElement === this.canvas ||
            document.webkitPointerLockElement === this.canvas
        ){
            // we've got a pointerlock for our element, add a mouselistener
            document.addEventListener("mousemove", this.moveCallback, false);
        } else {
            // pointer lock is no longer active, remove the callback
            document.removeEventListener("mousemove", this.moveCallback, false);
        }
    }

    bindMouseEvents(canvas) {
        this.canvas = canvas;
        document.addEventListener('pointerlockchange', this.changeCallback.bind(this), false);
        document.addEventListener('mozpointerlockchange', this.changeCallback.bind(this), false);
        document.addEventListener('webkitpointerlockchange', this.changeCallback.bind(this), false);

        // when element is clicked, we're going to request a pointerlock
        canvas.onclick = function(){
            canvas.requestPointerLock = 
                canvas.requestPointerLock ||
                canvas.mozRequestPointerLock ||
                canvas.webkitRequestPointerLock
            ;

            // Ask the browser to lock the pointer
            canvas.requestPointerLock();
        };
    }
}