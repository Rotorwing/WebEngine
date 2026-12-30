class PointLight extends LightBase {
    constructor(name, engine, lightData) {
        super(name, engine, lightData);
        this.lightData.range = this.lightData.range ?? ((this.lightData.intensity ?? 1.0) * 2.0);
        this.lightData.volumeResolution = this.lightData.volumeResolution ?? Math.floor(Math.sqrt(this.lightData.range));
        this._volumeMeshData = new IcosphereData(name+"volume", this.lightData.range, this.lightData.volumeResolution, true); // Create a unit sphere mesh for the light volume
        

    }

    setup(){
        this.effect = new LightEffect(this._name + "_effect", this._engine, ShaderStore.getShader("defaultPointLightShader"));
        super.setup();
    }

    getUniformBuffer(){
        const wMatrix = this.getWorldMatrix();
        return [
            ...wMatrix,
            this.lightData.color[0], this.lightData.color[1], this.lightData.color[2], this.lightData.intensity,
            this.lightData.range*0.95, 0.0, 0.0, 0.0
        ];
    }

    get meshData(){
        return this._volumeMeshData;
    }

    set meshData(meshData){
        this._volumeMeshData = meshData;
    }
}