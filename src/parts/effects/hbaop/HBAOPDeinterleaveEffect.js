class HBAOPDeinterleaveEffect extends ComputeEffect {
    constructor(name, engine, shader) {
        super(name, engine, shader ?? ShaderStore.shaders['defaultHBAOPDeinterleaveEffectShader']);

        this.renderDescriptor = {};

        this.depthTexture;
        this.outputTextureArray;

        this.params = new Float32Array(2);
        this.paramsUniform;
    }

    setup(depthTexture, outputTextureArray){
        const device = this._engine.device;

        this.depthTexture = depthTexture; // depth should the linearized already
        this.outputTextureArray = outputTextureArray;

        this.paramsUniform = new Uniform('HBAO-Deinter', device, this.params);


        this.addTextureViewBinding(0);
        this.addTextureViewBinding(1);
        this.addUniformBinding(2, this.paramsUniform.buffer);

        this._build();
    }

    _build(){

        this.workgroupCount = [
            Math.ceil(this.outputTextureArray.width / 8),
            Math.ceil(this.outputTextureArray.height / 8)
        ]

        this.setTextureView(0, this.depthTexture.view);
        this.setTextureView(1, this.outputTextureArray.view);
        // this.setUniform(2, this.paramsUniform.buffer);
        this.updateParams();

        this._buildBindGroup();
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