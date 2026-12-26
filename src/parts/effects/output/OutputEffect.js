class OutputEffect extends Effect {
    constructor(name, engine, shader) {
        super(name, engine, shader ?? ShaderStore.shaders['defaultOutputEffectShader']);

        this.renderDescriptor = {
            colorAttachments: [
            { // renderView
                view: undefined,
                clearValue: [0.0, 0.0, 0.0, 1.0],
                loadOp: 'clear',
                storeOp: 'store',
                depthReadOnly: true,
            }
            ],
            // depthStencilAttachment: {
            //     view: undefined,
            //     depthClearValue: 1,
            //     depthLoadOp: 'clear',
            //     depthStoreOp: 'store',
            // },
        };

        this.sourceTexture = undefined;
    }

    setup(sourceTexture){
        this.sourceTexture = sourceTexture;
        this.addTextureViewBinding(0);
        this._build();
    }
    _build(){
        this.setTextureView(0, this.sourceTexture.view);

        this._buildBindGroup();
    }

    onRender(engine){
        super.onRender(engine);

        const colorTexture = engine._context.getCurrentTexture();
        this.renderDescriptor.colorAttachments[0].view = colorTexture.createView();

    }
}