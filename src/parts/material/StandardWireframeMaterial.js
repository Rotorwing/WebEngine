class StandardWireframeMaterial extends Material {
    constructor(name, engine) {
        super(name, engine, ShaderStore.getShader('defaultWireframeShader'));

        this._isDeferred = false;

        this._color = [1.0, 1.0, 1.0];

        this.setup(); // Setup doesn't need any args, so it can be called right away
    }

    setup() {
        this._build();
    }

    setColor(color) {
        this._color = color;
        this.dirtyUniforms();
    }

    getUniformBuffer(){
        return [...this._color, 0]
    }
}