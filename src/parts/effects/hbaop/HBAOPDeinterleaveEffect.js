class HBAOPDeinterleaveEffect extends ComputeEffect {
    constructor(name, engine, shader) {
        super(name, engine, shader ?? ShaderStore.shaders['HBAOPDeinterleaveEffectShader']);

        this.renderDescriptor = {};

        this.depthTexture;
        this.outputTextureArray;

        this.params = new Float32Array(2);
        this.paramsUniform;
    }

    setup(depthTexture, outputTextureArray){
        const device = this._engine.device;

        this.depthTexture = depthTexture;
        this.outputTextureArray = outputTextureArray;

        this.workgroupCount = [
            Math.ceil(outputTextureArray.width / 8),
            Math.ceil(outputTextureArray.height / 8)
        ]

        this.paramsUniform = new Uniform('HBAO-Deinter', device, this.params);
        this.updateParams();


        this.bindTextureView(0, depthTexture.depthView);
        this.bindTextureView(1, outputTextureArray.view);
        this.bindUniform(2, this.paramsUniform.buffer);

        this._build();
    }

    updateParams(){
        this.params[0] = this._engine.camera.near;
        this.params[1] = this._engine.camera.far;
        this.paramsUniform.writeBuffer(this._engine.device);
    }

    setBindGroups(passEncoder){
        passEncoder.setBindGroup(0, this._bindGroup);
    }

    
    onRender(engine){
        super.onRender(engine);
    }

    onResize(engine){
        this._build();
    }
}