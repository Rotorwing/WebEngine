class TonemapEffect extends Effect {
    constructor(name, engine, shader) {
        super(name, engine, shader ?? ShaderStore.shaders['defaultTonemapEffectShader']);

        this.renderDescriptor = {
            label: 'TonemapEffectRenderDescriptor',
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
        this.destinationTexture = undefined;
    }

    setup(sourceTexture, destinationTexture){
        this.sourceTexture = sourceTexture;
        this.destinationTexture = destinationTexture;
        this.addTextureViewBinding(0);
        this._build();
    }
    _build(){
        this.setTextureView(0, this.sourceTexture.view);
        this.renderDescriptor.colorAttachments[0].view = this.destinationTexture.view;

        this._buildBindGroup();
    }
}