class RingLight extends PointLight {
    constructor(name, engine, lightData) {
        super(name, engine, lightData);
        this.lightData.range = this.lightData.range ?? ((this.lightData.intensity ?? 1.0) * 2.0);
        this.lightData.volumeResolution = this.lightData.volumeResolution ?? Math.floor(Math.sqrt(this.lightData.range));
        this._volumeMeshData = new IcosphereData(name+"volume", this.lightData.range, this.lightData.volumeResolution, true); // Create a unit sphere mesh for the light volume
        
        this.lightData.width = 1.8;
        this.lightData.height = 3;
    }

    setup(){
        this.effect = new LightEffect(this._name + "_effect", this._engine, ShaderStore.getShader("defaultRingLightShader"));
        LightBase.prototype.setup.call(this);
    }

    getUniformBuffer(){
        const wMatrix = this.getWorldMatrix();
        // const worldPosition = this.getWorldPosition();
        const normalVector = this.getWorldDirection(glMatrix.vec3.fromValues(0,1,0));
        const upVector = this.getWorldDirection(glMatrix.vec3.fromValues(0,0,1));
        return [
            ...wMatrix,
            ...normalVector, 1.0,
            ...upVector, 1.0,
            this.lightData.width/2, this.lightData.height/2, 1.0, 1.0,
            this.lightData.color[0], this.lightData.color[1], this.lightData.color[2], this.lightData.intensity,
            this.lightData.range*0.95, 0.0, 0.0, 0.0,
        ];
    }

    get meshData(){
        return this._volumeMeshData;
    }

    set meshData(meshData){
        this._volumeMeshData = meshData;
    }
}