class PortalEntity extends EntityBase {
    static fileName = "portalMesh";
    static rootName = "Portal";

    constructor(engine, name, color, initPhysics=true){
        super(engine, name, initPhysics);
        this.width = 1.8;
        this.height = 2.85;
        this.color = color ?? [0.2,0.3,0.9];

        this.light = new RingLight(this.name+'_light', engine, {intensity: 0.05, color: this.color, range: 7, volumeResolution: 3});
        this.light.setup();
        this.portalMask = new PortalMaskMesh(this.name+"_maskMesh", this.engine, this.width*0.75, this.height*0.75);
        this.portalMask.parent = this.root;
        this.light.parent = this.root;

        /** @type {PortalEntity} */
        this._pair = null;

        this.camera = new Camera(name+'_camera');

        this.cameraDebug = new Box(name+'_cameraDebug', engine, 0.25, 0.25, 0.25, new StandardFlatMaterial(name+'_cameraDebugMaterial', engine));
        this.cameraDebug.material.setColor(this.color);
        // this.cameraDebug.parent = this.camera;
        // engine.addMesh(this.cameraDebug);

        this._invWorldMat = glMatrix.mat4.create();
        this._mirrorVector = glMatrix.vec3.fromValues(1,-1,1);
        this._tmpVec = [
            glMatrix.vec3.create(),
            glMatrix.vec3.create(),
            glMatrix.vec3.create()
        ]

        this.engine.onBeforeRender.addListener(()=>{
            this.updateCamera();
        });
    }

    updateCamera(){
        const playerCamera = this.engine.camera;
        const thisMatrix = this.root.getWorldMatrix();
        const pairMatrix = this.pair.root.getWorldMatrix();
        const thisMatInv = glMatrix.mat4.invert(this._invWorldMat, thisMatrix);

        const cameraPosLocal = this._tmpVec[0];
        glMatrix.vec3.transformMat4(cameraPosLocal, playerCamera.getWorldPosition(), this._invWorldMat);

        const mirroredPosition = this._tmpVec[1];
        glMatrix.vec3.mul(mirroredPosition, cameraPosLocal, this._mirrorVector);

        const newCameraPositionWorld = this._tmpVec[2];
        glMatrix.vec3.transformMat4(newCameraPositionWorld, mirroredPosition, pairMatrix);

        this.camera.setPosition(newCameraPositionWorld);
        this.cameraDebug.setPosition(newCameraPositionWorld);
    }

    setPair(portal){
        this._pair = portal;
        portal._pair = this;
    }

    get pair(){
        return this._pair;
    }

    initPhysics(){
    
        

    }

    /**
     * @param {WebEngine} engine 
     */
    addToScene(engine){
        const _engine = engine ?? this.engine;
        for(const node of this.nodes){
            if(node instanceof Mesh){
                _engine.addMesh(node);
            }
        }
        _engine.addLight(this.light);
        _engine.addPortal(this);
    }

    static onLoad(){
        this.srcRootNode.scale = glMatrix.vec3.fromValues(1.4,1.4,1.45);
    }
    
}