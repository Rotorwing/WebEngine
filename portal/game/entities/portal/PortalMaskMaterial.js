class PortalMaskMaterial extends Material {
    constructor(name, engine) {
        super(name, engine, ShaderStore.getShader('defaultPortalMaskShader'));
        this._isDeferred = false;


        this.setup(); // Setup doesn't need any args, so it can be called right away
    }

    setup() {
        this._build();
    }

    // getUniformBuffer(){
    //     return []
    // }
}